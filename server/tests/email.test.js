import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { sendBriefEmail, sendForwardedEdition, sendMagicLink, sendWelcomeEmail } from "../email.js";

const user = { email: "reader@example.com", name: "Test Reader", timezone: "UTC", unsubscribe_token: "unsub-token" };
const brief = {
  headline: "Postgres <19> ships",
  editor_note: "The release is the read.",
  editor_pick: "HN1",
  pull_quote: "Boring keeps winning.",
  sections: [
    {
      topic: "Databases",
      stories: [
        { ref: "HN1", title: "Postgres 19", tldr: "It shipped.", source: "hackernews", url: "https://example.com/pg", meta: { score: 200, comments: 50 } },
        { ref: "AX0", title: "A paper", tldr: "It argues.", source: "arxiv", url: "https://example.com/paper", meta: { categories: ["cs.LG"] } },
      ],
    },
  ],
};
const sent = () => send.mock.calls.at(-1)[0];

describe("outgoing email", () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ data: { id: "1" }, error: null });
  });

  it("renders the brief with its stories, links and unsubscribe route", async () => {
    await sendBriefEmail({ user, brief, slug: "abc", viewToken: "tok" });
    const { html, text, headers } = sent();
    expect(html).toContain("https://dispatch.test/edition/abc?t=tok");
    expect(html).toContain("https://dispatch.test/unsubscribe?t=unsub-token");
    expect(headers["List-Unsubscribe"]).toBe("<https://dispatch.test/api/unsubscribe?t=unsub-token>");
    expect(html).toContain("arXiv");
    for (const st of brief.sections[0].stories) {
      expect(html).toContain(st.url);
      expect(text).toContain(st.title);
    }
  });

  it("escapes text that came from the model or a source", async () => {
    await sendBriefEmail({ user, brief, slug: "abc", viewToken: "tok" });
    expect(sent().html).toContain("Postgres &lt;19&gt; ships");
    expect(sent().html).not.toContain("<19>");
  });

  it("dates the edition in the reader's timezone", async () => {
    vi.useFakeTimers({ now: new Date("2026-03-01T20:00:00Z") });
    await sendBriefEmail({ user: { ...user, timezone: "Pacific/Auckland" }, brief, slug: "abc", viewToken: "tok" });
    vi.useRealTimers();
    expect(sent().text).toContain("MONDAY, MARCH 2");
  });

  it("covers the magic link, welcome and forward messages", async () => {
    await sendMagicLink({ to: user.email, verifyUrl: "https://dispatch.test/verify?token=t" });
    expect(sent().html).toContain("https://dispatch.test/verify?token=t");
    await sendWelcomeEmail({ user });
    expect(sent().html).toContain("Welcome, Test.");
    await sendForwardedEdition({ toEmail: "friend@example.com", fromName: "Test", brief, inviteToken: "inv" });
    expect(sent()).toMatchObject({ to: "friend@example.com" });
    expect(sent().html).toContain("https://dispatch.test/i/inv");
  });

  it("throws when the provider reports an error", async () => {
    send.mockResolvedValue({ data: null, error: { message: "domain not verified" } });
    await expect(sendMagicLink({ to: user.email, verifyUrl: "x" })).rejects.toThrow("domain not verified");
  });
});
