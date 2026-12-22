import { describe, it, expect } from "vitest";
import { buildPrompt } from "../brief.js";

const prompt = buildPrompt({
  role: "software_engineer",
  skillLevel: "intermediate",
  domains: ["Backend Development"],
  depth: "standard",
  clusters: [],
  commentsByRef: {},
});

// These tests assert the SHAPE of the editor-voice prompt — they don't call OpenAI.
// They catch regressions where someone weakens the voice rules accidentally.
//
// The prompt's voice contract is the most valuable single asset of the product;
// these tests make it impossible to silently delete the rules.

describe("editor voice prompt contract", () => {
  it("declares the 'No exclamation marks. Ever.' rule", () => {
    expect(prompt).toMatch(/No exclamation marks\.\s*Ever\./i);
  });

  it("bans LinkedIn-isms", () => {
    expect(prompt).toMatch(/thrilled to share|humbled to announce|passionate about/i);
  });

  it("bans the worst marketing words", () => {
    const required = ["revolutionary", "game-changing", "stunning", "transformative", "cutting-edge"];
    for (const word of required) {
      expect(prompt).toContain(word);
    }
  });

  it("includes at least 5 BAD/GOOD voice pair examples", () => {
    const badCount = (prompt.match(/^\s*BAD:/gm) || []).length;
    const goodCount = (prompt.match(/^\s*GOOD:/gm) || []).length;
    expect(badCount).toBeGreaterThanOrEqual(5);
    expect(goodCount).toBeGreaterThanOrEqual(5);
    expect(goodCount).toBeGreaterThanOrEqual(badCount); // every BAD needs a GOOD
  });

  it("requires editor_note to name a specific story (not abstract category)", () => {
    expect(prompt).toMatch(/MUST name at least one specific story by subject/i);
  });

  it("asks for no more stories than the day deserves", () => {
    expect(prompt).toMatch(/There is no minimum to fill/i);
    expect(prompt).not.toMatch(/at least \d stories/i);
  });

  it("declares The Editor's Take field with anti-hedging guidance", () => {
    expect(prompt).toMatch(/The Editor's Take|"take":/i);
    expect(prompt).toMatch(/Take a side\.?\s*Don't hedge/i);
  });

  it("carries a variant's voice note only when there is one", () => {
    const args = { role: "r", skillLevel: "s", domains: ["d"], depth: "skim", clusters: [], commentsByRef: {} };
    expect(buildPrompt(args)).not.toContain("VOICE NOTE");
    expect(buildPrompt({ ...args, editorVoiceNote: "Be terse." })).toContain("VOICE NOTE FOR THIS EDITION: Be terse.");
  });

  it("requires JSON-only output (no markdown fences)", () => {
    expect(prompt).toMatch(/Output ONLY valid JSON/i);
  });
});
