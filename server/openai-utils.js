// Wave N Day 3 — OpenAI call hardening.
//
// Two helpers:
//   withTimeout(promise, ms)  — race the promise against a timeout; rejects with TimeoutError
//   callOpenAIWithRetry(fn)   — wraps a non-streaming OpenAI call with a timeout and retries on transient errors
//
// Streaming calls use AbortController directly (see brief.js generateBriefStream) — retries
// mid-stream would corrupt the SSE protocol so we DO NOT retry there. Just fail cleanly.

import OpenAI from "openai";
import { captureError } from "./observability.js";

const DEFAULT_TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [250];
const PATIENT_DELAYS_MS = [8_000, 15_000]; // free keys: a per-minute limit or a busy model needs longer to clear
const STREAM_CEILING_MS = 60_000;

export class TimeoutError extends Error {
  constructor(ms) {
    super(`OpenAI call timed out after ${ms}ms`);
    this.name = "TimeoutError";
    this.transient = true;
  }
}

export function withTimeout(promise, ms = DEFAULT_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** No credit left, or a limit that resets tomorrow: no amount of retrying fixes it. */
const outOfQuota = (err) => err.type === "insufficient_quota" || /per day/i.test(err.message);

/** What to tell a reader whose edition couldn't be written. */
export const writerError = (err) =>
  outOfQuota(err)
    ? "The editor has written all it can for today, and starts again tomorrow. Today's published edition is ready to read."
    : "The editor couldn't finish this one. Try again in a minute.";

function isTransient(err) {
  if (!err) return false;
  if (err instanceof TimeoutError) return true;
  if (outOfQuota(err)) return false;
  const status = err.status || err.code;
  if (status === "ECONNRESET" || status === "ETIMEDOUT" || status === "ENETDOWN") return true;
  // OpenAI SDK errors expose `.status` for HTTP code
  if (typeof status === "number" && status >= 500 && status < 600) return true;
  if (typeof status === "number" && status === 429) return true; // brief backoff helps with rate limits too
  return false;
}

/** Gemini puts its errors in a list. The library can't read that, and reports a daily limit as "429 (no body)". */
async function readableErrors(url, init) {
  const res = await fetch(url, init);
  if (res.ok) return res;
  let body = await res.text();
  try {
    const parsed = JSON.parse(body);
    if (Array.isArray(parsed)) body = JSON.stringify(parsed[0]);
  } catch {
    // not JSON: pass it on as it is
  }
  return new Response(body, { status: res.status, statusText: res.statusText });
}

/** The model client. It doesn't retry unless told to, because callOpenAIWithRetry already does. */
export const modelClient = (options) =>
  new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "missing-at-runtime", maxRetries: 0, fetch: readableErrors, ...options });

let nextSlot = 0;

/** Spaces calls out when OPENAI_MAX_RPM is set, for keys with a requests-per-minute limit. */
async function waitForSlot() {
  const rpm = Number(process.env.OPENAI_MAX_RPM);
  if (!rpm) return;
  const at = Math.max(Date.now(), nextSlot);
  nextSlot = at + 60_000 / rpm;
  await new Promise((r) => setTimeout(r, at - Date.now()));
}

/**
 * Wrap a function that returns an OpenAI call promise. Adds a timeout and retries transient errors: once,
 * or twice with longer waits when OPENAI_MAX_RPM marks a free key.
 *
 * Usage:
 *   const resp = await callOpenAIWithRetry(
 *     () => openai.chat.completions.create({ ... }),
 *     { timeoutMs: 15000, endpoint: "deep_dive" }
 *   );
 */
export async function callOpenAIWithRetry(
  fn,
  { timeoutMs = DEFAULT_TIMEOUT_MS, endpoint = "openai", paced = true } = {}
) {
  const delays = process.env.OPENAI_MAX_RPM ? PATIENT_DELAYS_MS : RETRY_DELAYS_MS;
  for (let attempt = 0; ; attempt++) {
    if (paced) await waitForSlot();
    try {
      return await withTimeout(fn(), timeoutMs);
    } catch (err) {
      const retry = isTransient(err) && attempt < delays.length;
      if (!retry) {
        captureError(err, { source: endpoint, retry: isTransient(err) ? "exhausted" : "no" });
        throw err;
      }
      console.warn(`[${endpoint}] transient error, retrying:`, err.message.split("\n")[0].slice(0, 160));
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
  }
}

export { STREAM_CEILING_MS, DEFAULT_TIMEOUT_MS };
