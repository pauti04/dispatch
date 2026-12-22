import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const load = (env) => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  vi.resetModules();
  return import("../email.js");
};

describe("MAIL_DIR", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("writes email to the folder instead of sending it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dispatch-mail-"));
    const { sendMagicLink } = await load({ MAIL_DIR: dir });
    await sendMagicLink({ to: "reader@example.com", verifyUrl: "https://dispatch.test/verify?token=abc" });
    const [file] = readdirSync(dir);
    expect(file).toMatch(/^\d+ reader@example\.com Your Dispatch login link\.html$/);
    expect(readFileSync(join(dir, file), "utf8")).toContain("verify?token=abc");
  });

  it("is ignored in production, because the messages contain sign-in links", async () => {
    const { MAIL_DIR } = await load({ MAIL_DIR: "/tmp/nope", NODE_ENV: "production" });
    expect(MAIL_DIR).toBe("");
  });
});
