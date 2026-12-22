import { afterEach, describe, expect, it } from "vitest";
import { extractText, isPrivate, readArticles, robotsAllowPath } from "../articles.js";
import { articlePage } from "./helpers/harness.js";

const story = (url, extra = {}) => ({ primary: { kind: "hn", ref: url, item: { url, hn_url: "https://news.ycombinator.com/item?id=1", ...extra } } });
const page = (body, init = {}) => new Response(body, { headers: { "content-type": "text/html" }, ...init });

describe("reading the articles", () => {
  const realFetch = globalThis.fetch;
  let asked;
  const serve = (routes) => {
    asked = [];
    globalThis.fetch = async (input) => {
      asked.push(String(input));
      return routes[String(input)]?.() ?? page("", { status: 404 });
    };
  };
  afterEach(() => {
    globalThis.fetch = realFetch;
  });
  const urls = async (clusters) => (await readArticles(clusters)).map((c) => c.primary.item.url);

  it("keeps the article and leaves the page furniture behind", () => {
    const text = extractText(articlePage("Git 2.98"));
    expect(text).toMatch(/^Git 2\.98\nThe team behind Git 2\.98/);
    expect(text).not.toContain("Pricing");
  });

  it("follows a redirect, and drops stories it can't read", async () => {
    serve({
      "https://a.test/old": () => page("", { status: 301, headers: { location: "/new" } }),
      "https://a.test/new": () => page(articlePage("Moved")),
      "https://a.test/thin": () => page("<article>Subscribe to read.</article>"),
      "https://a.test/pdf": () => page("%PDF", { headers: { "content-type": "application/pdf" } }),
    });
    const all = ["old", "thin", "pdf", "gone"].map((p) => story(`https://a.test/${p}`));
    expect(await urls(all)).toEqual(["https://a.test/old"]);
  });

  it("never opens an address inside a private network, even through a redirect", async () => {
    serve({ "https://b.test/link": () => page("", { status: 302, headers: { location: "http://metadata.internal/keys" } }) });
    expect(await urls([story("https://b.test/link"), story("http://db.internal/"), story("https://b.test:8443/x"), story("file:///etc/passwd")])).toEqual([]);
    expect(asked.filter((u) => u.includes("internal") || u.includes("8443") || u.startsWith("file"))).toEqual([]);
  });

  it("tells private addresses from public ones, in either notation", () => {
    const v4 = (address) => isPrivate({ address, family: 4 });
    const v6 = (address) => isPrivate({ address, family: 6 });
    expect(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0"].every(v4)).toBe(true);
    expect(["::1", "::", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:127.0.0.1"].every(v6)).toBe(true);
    expect(["93.184.216.34", "8.8.8.8", "172.32.0.1"].some(v4)).toBe(false);
    expect(["2606:4700::1111", "::ffff:8.8.8.8"].some(v6)).toBe(false);
  });

  it("does not read a page the site asks robots to leave alone", async () => {
    serve({
      "https://c.test/robots.txt": () => new Response("User-agent: *\nDisallow: /private"),
      "https://c.test/private/post": () => page(articlePage("Private")),
      "https://c.test/public": () => page(articlePage("Public")),
    });
    expect(await urls([story("https://c.test/private/post"), story("https://c.test/public")])).toEqual(["https://c.test/public"]);
    expect(asked).not.toContain("https://c.test/private/post");
  });

  it("uses a text post's own words", async () => {
    serve({});
    const url = "https://news.ycombinator.com/item?id=2";
    expect(await urls([story(url, { hn_url: url, text: "Ask HN. ".repeat(80) })])).toEqual([url]);
  });
});

describe("robotsAllowPath()", () => {
  it("prefers rules written for us, then the longest match", () => {
    const robots = "User-agent: dispatch-brief\nAllow: /\n\nUser-agent: *\nDisallow: /";
    expect(robotsAllowPath(robots, "/post")).toBe(true);
    const mixed = "User-agent: a\nUser-agent: *\nDisallow: /blog\nAllow: /blog/public\nDisallow: /*.pdf$";
    expect(robotsAllowPath(mixed, "/blog/post")).toBe(false);
    expect(robotsAllowPath(mixed, "/blog/public/post")).toBe(true);
    expect(robotsAllowPath(mixed, "/files/a.pdf")).toBe(false);
    expect(robotsAllowPath(mixed, "/files/a.pdf?view=1")).toBe(true);
    expect(robotsAllowPath("", "/anything")).toBe(true);
  });
});
