import { describe, it, expect, vi } from "vitest";
import { withTimeout, callOpenAIWithRetry, modelClient, writerError, TimeoutError } from "../openai-utils.js";

describe("withTimeout()", () => {
  it("resolves when the promise finishes within the budget", async () => {
    const result = await withTimeout(Promise.resolve("ok"), 1000);
    expect(result).toBe("ok");
  });

  it("rejects with TimeoutError when the promise exceeds the budget", async () => {
    const slow = new Promise((resolve) => setTimeout(() => resolve("late"), 200));
    await expect(withTimeout(slow, 50)).rejects.toThrow(TimeoutError);
  });

  it("forwards real rejections from the wrapped promise", async () => {
    const failing = Promise.reject(new Error("real failure"));
    await expect(withTimeout(failing, 100)).rejects.toThrow("real failure");
  });
});

describe("callOpenAIWithRetry()", () => {
  it("returns the first-attempt result when successful", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      return "result";
    };
    const result = await callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" });
    expect(result).toBe("result");
    expect(calls).toBe(1);
  });

  it("does NOT retry on non-transient errors (e.g. 400 bad request)", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      const err = new Error("bad request");
      err.status = 400;
      throw err;
    };
    await expect(
      callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" })
    ).rejects.toThrow("bad request");
    expect(calls).toBe(1);
  });

  it("retries once on transient errors (5xx, ECONN, timeout)", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      if (calls === 1) {
        const err = new Error("server error");
        err.status = 503;
        throw err;
      }
      return "ok after retry";
    };
    const result = await callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" });
    expect(result).toBe("ok after retry");
    expect(calls).toBe(2);
  });

  it("gives up at once on a limit that resets tomorrow", async () => {
    const fn = vi.fn(async () => {
      throw Object.assign(new Error("429 Embed content requests per day limit exceeded"), { status: 429 });
    });
    await expect(callOpenAIWithRetry(fn, { endpoint: "test" })).rejects.toThrow("per day");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("reads Gemini's errors, which come in a list, and asks only once", async () => {
    const error = { code: 429, message: "Generate content requests per day limit exceeded on Free Tier.", status: "RESOURCE_EXHAUSTED" };
    const fetched = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([{ error }], { status: 429 }));
    const ask = () => modelClient().chat.completions.create({ model: "m", messages: [] });
    const err = await callOpenAIWithRetry(ask, { endpoint: "test" }).catch((e) => e);
    expect(err.message).toContain("per day");
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(writerError(err)).toContain("starts again tomorrow");
    expect(writerError(new Error("503"))).toContain("Try again in a minute");
    fetched.mockRestore();
  });

  it("retries on rate-limit 429", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      if (calls === 1) {
        const err = new Error("rate limit");
        err.status = 429;
        throw err;
      }
      return "ok";
    };
    const result = await callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" });
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });

  it("does not retry when the account is out of credits", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      throw Object.assign(new Error("no credits"), { status: 429, type: "insufficient_quota" });
    };
    await expect(callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" })).rejects.toThrow("no credits");
    expect(calls).toBe(1);
  });

  it("gives up after exactly one retry (max 2 attempts total)", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      const err = new Error("always fails");
      err.status = 503;
      throw err;
    };
    await expect(
      callOpenAIWithRetry(fn, { timeoutMs: 100, endpoint: "test" })
    ).rejects.toThrow("always fails");
    expect(calls).toBe(2);
  });

  it("retries on TimeoutError specifically", async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      if (calls === 1) {
        return new Promise((resolve) => setTimeout(() => resolve("late"), 500));
      }
      return "fast";
    };
    const result = await callOpenAIWithRetry(fn, { timeoutMs: 30, endpoint: "test" });
    expect(result).toBe("fast");
    expect(calls).toBe(2);
  });

  it("spaces calls out when OPENAI_MAX_RPM is set", async () => {
    process.env.OPENAI_MAX_RPM = "1200"; // one every 50 ms
    try {
      const started = Date.now();
      await Promise.all([1, 2, 3].map(() => callOpenAIWithRetry(async () => "ok", { endpoint: "test" })));
      expect(Date.now() - started).toBeGreaterThanOrEqual(95);
    } finally {
      delete process.env.OPENAI_MAX_RPM;
    }
  });

  // Last, because moving the clock forward also moves the next free slot.
  it("waits longer and tries twice more on a free key", async () => {
    vi.useFakeTimers();
    vi.stubEnv("OPENAI_MAX_RPM", "600");
    let calls = 0;
    const fn = async () => {
      if (++calls < 3) throw Object.assign(new Error("busy"), { status: 503 });
      return "ok";
    };
    const result = callOpenAIWithRetry(fn, { endpoint: "test" });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(30_000);
    await expect(result).resolves.toBe("ok");
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
});
