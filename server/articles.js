// Reads the pages behind the day's stories, so a brief is written from the articles and not from
// their headlines. A story whose page can't be read is left out of the pool.

import { lookup } from "node:dns/promises";
import { BlockList } from "node:net";
import { parse } from "node-html-parser";

const AGENT = "dispatch-brief";
const HEADERS = { "User-Agent": `${AGENT}/1.0`, Accept: "text/html,text/plain;q=0.9" };
const MIN_CHARS = 400;
const MAX_CHARS = 20_000;
const MAX_BYTES = 3_000_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 4;
const PARALLEL = 12;
const CACHE_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE = 500;

/* ─── Fetching pages other people chose ────────────────────── */

// Anyone can submit a link to the sites we read, so never follow one into a private network.
const PRIVATE = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
]) PRIVATE.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
]) PRIVATE.addSubnet(net, bits, "ipv6");

/** IPv4 addresses written as IPv6 (::ffff:10.0.0.1) are checked against the IPv4 list. */
export const isPrivate = ({ address, family }) => PRIVATE.check(address, family === 6 ? "ipv6" : "ipv4");

async function assertPublic(url) {
  if (!/^https?:$/.test(url.protocol) || url.port) throw new Error("not a public web address");
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  if (!addresses.length || addresses.some(isPrivate)) {
    throw new Error("not a public web address");
  }
}

async function readBody(res) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body || []) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error("page is too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function get(address, signal, { checkRobots }) {
  let url = new URL(address);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url);
    if (checkRobots && !(await robotsAllow(url, signal))) throw new Error("the site asks not to be read");
    const res = await fetch(url, { redirect: "manual", headers: HEADERS, signal });
    const next = res.status >= 300 && res.status < 400 && res.headers.get("location");
    if (!next) return res;
    await res.body?.cancel();
    url = new URL(next, url);
  }
  throw new Error("too many redirects");
}

/* ─── robots.txt ───────────────────────────────────────────── */

const robotsByOrigin = new Map();

/** Whether a robots.txt lets us read a path. The longest matching rule wins, and allow wins a tie. */
export function robotsAllowPath(robots, path) {
  const groups = [];
  let open = false;
  for (const line of robots.split(/\r?\n/)) {
    const [, key, value] = line.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i) || [];
    if (!key) continue;
    const field = key.toLowerCase();
    if (field === "user-agent") {
      if (!open) groups.push({ agents: [], rules: [] });
      open = true;
      groups.at(-1).agents.push(value.toLowerCase());
    } else if (groups.length && (field === "allow" || field === "disallow")) {
      open = false;
      if (value) groups.at(-1).rules.push({ allow: field === "allow", value });
    }
  }
  const named = groups.filter((g) => g.agents.includes(AGENT));
  const rules = (named.length ? named : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  const matches = ({ value }) => {
    const pattern = value.replace(/\$$/, "").split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    return new RegExp(`^${pattern}${value.endsWith("$") ? "$" : ""}`).test(path);
  };
  const [rule] = rules.filter(matches).sort((a, b) => b.value.length - a.value.length || b.allow - a.allow);
  return rule ? rule.allow : true;
}

async function robotsAllow(url, signal) {
  if (robotsByOrigin.size > MAX_CACHE) robotsByOrigin.clear();
  let hit = robotsByOrigin.get(url.origin);
  if (!hit || Date.now() - hit.at > CACHE_MS) {
    const text = get(`${url.origin}/robots.txt`, signal, { checkRobots: false })
      .then((res) => (res.ok ? readBody(res) : ""))
      .catch(() => "");
    hit = { at: Date.now(), text };
    robotsByOrigin.set(url.origin, hit);
  }
  return robotsAllowPath(await hit.text, url.pathname + url.search);
}

/* ─── From page to text ────────────────────────────────────── */

const CLUTTER = "script,style,noscript,template,svg,iframe,nav,footer,aside,form,button";
const BODIES = ["blockquote.abstract", "article", "main", "[role=main]", "body"];

export function extractText(html) {
  const root = parse(html);
  root.querySelectorAll(CLUTTER).forEach((node) => node.remove());
  for (const selector of BODIES) {
    const longest = root
      .querySelectorAll(selector)
      .map((node) => node.structuredText.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim())
      .sort((a, b) => b.length - a.length)[0];
    if (longest?.length >= MIN_CHARS) return longest.slice(0, MAX_CHARS);
  }
  return "";
}

async function readPage(address) {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const res = await get(address, signal, { checkRobots: true });
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !/text\/(html|plain)/.test(type)) {
    await res.body?.cancel();
    throw new Error(res.ok ? `can't read ${type || "an unknown type"}` : `HTTP ${res.status}`);
  }
  const body = await readBody(res);
  return type.includes("plain") ? body.trim().slice(0, MAX_CHARS) : extractText(body);
}

const pages = new Map();

function readOnce(address) {
  const hit = pages.get(address);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.text;
  if (pages.size >= MAX_CACHE) pages.delete(pages.keys().next().value);
  const text = readPage(address).catch((err) => {
    console.warn(`article skipped: ${address} (${err.cause?.code || err.message})`);
    return "";
  });
  pages.set(address, { at: Date.now(), text });
  return text;
}

/** The text a story is about: a paper's abstract, a post's own text, or the page it links to. */
function sourceText({ kind, item }) {
  if (kind === "ax") return item.summary || "";
  if (item.url === item.hn_url) return item.text || "";
  return readOnce(item.url);
}

/** Adds `article` to each cluster and drops the ones there is nothing to read for. */
export async function readArticles(clusters) {
  const queue = [...clusters];
  const texts = new Map();
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) texts.set(c, await sourceText(c.primary));
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  const read = clusters.filter((c) => texts.get(c).length >= MIN_CHARS).map((c) => ({ ...c, article: texts.get(c) }));
  if (read.length < clusters.length) {
    console.log(`articles: read ${read.length} of ${clusters.length}; the rest are left out`);
  }
  return read;
}
