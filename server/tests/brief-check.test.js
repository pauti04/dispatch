import { describe, expect, it } from "vitest";
import { checkBrief, dropCopiedLines, isRealComment } from "../brief-check.js";

const story = (ref, extra = {}) => ({ ref, title: ref, tldr: "It shipped.", why_it_matters: "Worth an hour.", ...extra });
const brief = (extra = {}) => ({
  headline: "Postgres 19 ships",
  editor_note: "The Postgres release is the read.",
  editor_pick: "HN0",
  sections: [
    { topic: "Backend", stories: [story("HN0"), story("HN1"), story("HN2")] },
    { topic: "Tools", stories: [story("GH0"), story("LO0")] },
  ],
  ...extra,
});

describe("checkBrief()", () => {
  it("passes a brief that follows the rules", () => {
    expect(checkBrief(brief())).toEqual([]);
  });

  it("accepts a one-story brief on a quiet day", () => {
    expect(checkBrief(brief({ sections: [{ topic: "Backend", stories: [story("HN0")] }] }))).toEqual([]);
  });

  it("flags voice-rule violations with the field they are in", () => {
    expect(checkBrief(brief({ headline: "Postgres 19 ships!" }))).toEqual(["headline contains an exclamation mark"]);
    expect(checkBrief(brief({ take: "A Game-Changing release." }))).toEqual(['take uses the banned phrase "Game-Changing"']);
    expect(checkBrief(brief({ pull_quote: "Ship it \u{1F680}" }))).toEqual(["pull_quote contains an emoji"]);
  });

  it("flags a pull quote taken from a commenter", () => {
    const comments = ["[alice] A focused tool that does one thing well starts getting PRs and issues for tangential features."];
    const lifted = brief({ pull_quote: "A focused tool that does one thing well starts getting PRs for tangential features." });
    expect(checkBrief(lifted, comments)).toEqual(["pull_quote is lifted from a comment or a story's own description; write your own line"]);
    expect(checkBrief(brief({ pull_quote: "Boring keeps winning the argument." }), comments)).toEqual([]);
  });

  it("does not hold a reader's comment or a word fragment to the editor's rules", () => {
    expect(checkBrief(brief({ featured_comment: { text: "Amazing!", author: "bob" } }))).toEqual([]);
    expect(checkBrief(brief({ take: "Overleveraged teams should wait." }))).toEqual([]);
  });
});

describe("copied style examples", () => {
  const instructions = `GOOD: "Half the comments think it's a wrapper; the other half are already using it in prod."
    GOOD: "Eval tooling is where the ML hiring bar moved this quarter."`;
  const copied = () => {
    const b = brief({ pull_quote: "Half the comments think it is a wrapper; the other half are already using it in prod." });
    b.sections[0].stories[0].why_it_matters = "Eval tooling is where the ML hiring bar moved this quarter; test suites matter more.";
    return b;
  };

  it("reports lines that reuse an example, even reworded", () => {
    const problems = checkBrief(copied(), [], instructions);
    expect(problems).toHaveLength(2);
    expect(problems.every((p) => p.includes("copies a style example"))).toBe(true);
    expect(checkBrief(brief(), [], instructions)).toEqual([]);
  });

  it("drops them rather than publishing them", () => {
    const b = copied();
    dropCopiedLines(b, [], instructions);
    expect(b.pull_quote).toBeUndefined();
    expect(b.sections[0].stories[0].why_it_matters).toBeUndefined();
    expect(b.headline).toBe(brief().headline);

    const tagline = brief({ pull_quote: "The agent harness performance optimization system." });
    dropCopiedLines(tagline, ["The agent harness performance optimization system. Skills and memory."], "");
    expect(tagline.pull_quote).toBeUndefined();
  });
});

describe("isRealComment()", () => {
  const comments = ["[alice] We moved to it last month and nobody noticed.", "[bob] Not convinced this is faster."];

  it("accepts a quote the author wrote, with small clean-ups", () => {
    expect(isRealComment({ author: "alice", text: "We moved to it last month, and nobody noticed" }, comments)).toBe(true);
  });

  it("rejects an invented quote, a swapped author, and an unknown author", () => {
    expect(isRealComment({ author: "alice", text: "This will replace every database we run" }, comments)).toBe(false);
    expect(isRealComment({ author: "bob", text: "We moved to it last month and nobody noticed" }, comments)).toBe(false);
    expect(isRealComment({ author: "carol", text: "Not convinced this is faster" }, comments)).toBe(false);
    expect(isRealComment({ author: "alice", text: "anything" }, undefined)).toBe(false);
  });
});
