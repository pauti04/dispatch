import { afterEach, describe, it, expect, vi } from "vitest";
import { canonicalUrl, fetchWhosHiring } from "../sources.js";

describe("canonicalUrl()", () => {
  it("strips UTM and ref tracking params", () => {
    expect(
      canonicalUrl("https://example.com/post?utm_source=hn&utm_medium=referral&ref=twitter&id=42")
    ).toBe("example.com/post?id=42");
  });

  it("normalizes www. host prefix", () => {
    expect(canonicalUrl("https://www.example.com/post")).toBe("example.com/post");
    expect(canonicalUrl("https://example.com/post")).toBe("example.com/post");
  });

  it("strips trailing slash and /index.html", () => {
    expect(canonicalUrl("https://example.com/page/")).toBe("example.com/page");
    expect(canonicalUrl("https://example.com/page/index.html")).toBe("example.com/page");
    expect(canonicalUrl("https://example.com/page/index.htm")).toBe("example.com/page");
  });

  it("lowercases host but preserves path case", () => {
    expect(canonicalUrl("https://Example.COM/Path/Page")).toBe("example.com/Path/Page");
  });

  it("returns the same canonical form for HN-shared, GitHub-trending, and Lobsters versions of the same URL", () => {
    const a = canonicalUrl("https://example.com/post?utm_source=hn");
    const b = canonicalUrl("https://www.example.com/post?utm_source=lobsters");
    const c = canonicalUrl("https://example.com/post/");
    expect(a).toBe(b);
    expect(b).toBe(c);
  });

  it("handles malformed URLs gracefully (no throw, returns lowercased input)", () => {
    expect(canonicalUrl("not a url")).toBe("not a url");
    expect(canonicalUrl("")).toBe("");
    expect(canonicalUrl(null)).toBe("");
    expect(canonicalUrl(undefined)).toBe("");
  });

  it("preserves query params that aren't tracking", () => {
    expect(canonicalUrl("https://example.com/search?q=hello&page=2")).toBe(
      "example.com/search?q=hello&page=2"
    );
  });
});

describe("fetchWhosHiring()", () => {
  afterEach(() => vi.unstubAllGlobals());

  const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
  const serve = (threads, comments = []) =>
    vi.stubGlobal("fetch", async (url) =>
      Response.json({ hits: String(url).includes("search_by_date") ? threads : comments })
    );

  it("reads postings from the current thread and skips replies to them", async () => {
    serve(
      [
        { objectID: "30", title: "Ask HN: Who wants to be hired?", created_at: daysAgo(3) },
        { objectID: "20", title: "Ask HN: Who is hiring? (December 2026)", created_at: daysAgo(3) },
      ],
      [
        { objectID: "21", parent_id: 20, comment_text: "Acme | Backend Engineer | Remote (EU&#x2F;UK)" },
        { objectID: "22", parent_id: 21, comment_text: "Is this open to contractors as well?" },
      ]
    );
    expect((await fetchWhosHiring()).map((p) => p.title)).toEqual(["Acme | Backend Engineer | Remote (EU/UK)"]);
  });

  it("returns nothing rather than a stale thread", async () => {
    serve([{ objectID: "10", title: "Ask HN: Who is hiring? (April 2020)", created_at: daysAgo(400) }]);
    expect(await fetchWhosHiring()).toEqual([]);
  });
});
