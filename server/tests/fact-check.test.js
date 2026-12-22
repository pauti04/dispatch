import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { flaggedPassages, inventedClaims, inventedNumbers, isFrom, namesStory, overstated, repeats, usefulAction } from "../fact-check.js";
import { startFakes } from "./helpers/harness.js";

const GIT = "Git 2.98 speeds up pushes. The jump from 2.56 is a signal that Git 3.0 is close, and SHA-256 becomes the default there.";
const BUN = "Bun now ships a package registry. It is free for public packages and has no paid plan yet.";

describe("isFrom()", () => {
  it("accepts a passage from the text, lightly trimmed, and nothing else", () => {
    expect(isFrom("the jump from 2.56 is a signal that Git 3.0 is close", GIT)).toBe(true);
    expect(isFrom("Git 2.98 lands with performance improvements and minor refinements", GIT)).toBe(false);
    expect(isFrom("", GIT)).toBe(false);
  });
});

describe("inventedNumbers()", () => {
  it("finds figures the source never gives", () => {
    expect(inventedNumbers("Git 2.98 is 40% faster and signals 3.0", GIT)).toEqual(["40"]);
    expect(inventedNumbers("It covers 1,200 files", "all 1200 files")).toEqual([]);
  });
});

describe("inventedClaims()", () => {
  it("finds loaded descriptions the source never uses", () => {
    expect(inventedClaims("It bypasses the proprietary driver", "It bypasses ROCm")).toEqual(["proprietary"]);
    expect(inventedClaims("A proprietary driver", "The driver is proprietary.")).toEqual([]);
    expect(inventedClaims("The new npm typosquatting, and a critical security update", "A certificate fix")).toEqual(["typosquat", "critical"]);
    expect(inventedClaims("A zero day rated critical", "Critical zero-day")).toEqual([]);
  });
});

describe("overstated()", () => {
  it("finds a figure given more strongly than the source gives it", () => {
    const source = "About 9,100 malicious skills in total. One had more than 8,000 copies, a 500+ point thread, and limits go up to 2x.";
    expect(overstated("Over 9,100 malicious skills", source)).toEqual(["“over 9,100”"]);
    expect(overstated("Free users get 2x limits", source)).toEqual(["2 without “up to”"]);
    expect(overstated("Over 8,000 copies of 9,100, over 500 points, up to 2x", source)).toEqual([]);
  });
});

describe("repeats()", () => {
  const stories = [{ title: "Over 8,000 malicious skills on skills.sh deliver Windows infostealers" }];
  it("finds page lines that make no point of their own", () => {
    const page = { editor_note: "Trusting markdown as code is a structural weakness. Audit your agent.", take: `${stories[0].title}.`, pull_quote: "Trusting markdown as code is a structural weakness." };
    expect(repeats(page, stories).cut).toEqual(["take", "pull_quote"]);
    const fresh = { editor_note: "Read the skills.sh report before you add anything.", take: "Directories that rank by installs reward whoever fakes installs.", pull_quote: "The agent runs whatever the file says." };
    expect(repeats(fresh, stories)).toEqual({ problems: [], cut: [] });
  });
  it("asks for the name instead of the whole title", () => {
    expect(repeats({ editor_note: `Read ${stories[0].title} before you install anything else today.` }, stories).problems).toHaveLength(1);
  });
});

describe("usefulAction()", () => {
  it("keeps advice that follows from the news, not setup steps or requests for help", () => {
    const keep = "If you maintain tooling that assumes SHA-1, test it against SHA-256 before 3.0.";
    expect(usefulAction(keep)).toBe(keep);
    expect(usefulAction("If you use macOS, run curl -fsSL https://example.com | sh.")).toBe("");
    expect(usefulAction("If you own a V620, open an issue with your results.")).toBe("");
    expect(usefulAction("If you want to try it, read the docs.")).toBe("");
  });
});

describe("namesStory()", () => {
  const titles = ["Over 8,000 malicious agent skills found on skills.sh", "Git 2.98 clears the way for 3.0"];
  it("wants the name of a story that is in the paper", () => {
    expect(namesStory("Read the skills.sh report first.", titles)).toBe(true);
    expect(namesStory("Git's jump is the story.", titles)).toBe(true);
    expect(namesStory("The market pressure is coming from cheaper models.", titles)).toBe(false);
  });
});

describe("flaggedPassages()", () => {
  it("finds the consequence buried under an upbeat opening", () => {
    const text = `Pushes are faster than ever in this release.\n${"Filler sentence about the team and the weather outside. ".repeat(40)}Version 3.0 will change the defaults, and old clients can no longer read new repositories.`;
    expect(flaggedPassages(text)).toEqual(["Version 3.0 will change the defaults, and old clients can no longer read new repositories."]);
  });
});

describe("factCheck()", () => {
  let fakes;
  let factCheck;
  beforeAll(async () => {
    fakes = await startFakes();
    process.env.OPENAI_BASE_URL = `${fakes.url}/v1`;
    ({ factCheck } = await import("../fact-check.js?fakes"));
  });
  afterAll(() => new Promise((r) => fakes.server.close(r)));
  beforeEach(() => (fakes.state.prompts.length = 0));

  const cluster = (ref, title, article) => ({ primary: { ref, item: { title } }, refs: [{ item: { title } }], article });
  const ctx = { clusters: [cluster("HN0", "Git 2.98", GIT), cluster("HN1", "Bun registry", BUN)], commentsByRef: {}, role: "software_engineer", skillLevel: "intermediate" };
  const draft = () => ({
    headline: "Git ships a routine release",
    editor_pick: "HN0",
    sections: [{ topic: "Tools", stories: [{ ref: "HN0", title: "Git 2.98", tldr: "Minor refinements." }, { ref: "HN1", title: "Bun registry", tldr: "A registry." }] }],
  });
  const git = { ref: "HN0", title: "Git 2.98 clears the way for 3.0", tldr: "The jump from 2.56 signals Git 3.0.", why_it_matters: "SHA-256 becomes the default.", action: "", evidence: "The jump from 2.56 is a signal that Git 3.0 is close" };
  const bun = { ref: "HN1", title: "Bun opens a registry", tldr: "Bun ships a registry.", why_it_matters: "", action: "", evidence: "Bun now ships a package registry" };
  const page = { headline: "Git 3.0 is close" };
  let marks = [];
  const answers = (...list) => {
    marks = [];
    fakes.state.answer = (prompt) => (prompt.includes("You are the last reader") ? { lines: marks } : list.length > 1 ? list.shift() : list[0]);
  };
  const refs = (b) => b.sections.flatMap((s) => s.stories.map((st) => st.ref));

  it("replaces the draft's vague line with what the article says", async () => {
    answers({ ...page, stories: [git, bun] });
    const brief = await factCheck(draft(), ctx);
    expect(brief.headline).toBe("Git 3.0 is close");
    expect(brief.sections[0].stories[0].tldr).toContain("signals Git 3.0");
    expect(fakes.state.prompts).toHaveLength(2);
    expect(fakes.state.prompts[0]).toContain("SHA-256 becomes the default there");
  });

  it("sends an invented figure back once and takes the corrected line", async () => {
    answers({ ...page, stories: [{ ...git, tldr: "Pushes are 90% faster." }, bun] }, { ...page, stories: [git, bun] });
    const brief = await factCheck(draft(), ctx);
    expect(fakes.state.prompts[1]).toContain("HN0 tldr states 90, which its article never mentions");
    expect(brief.sections[0].stories[0].tldr).toBe(git.tldr);
  });

  it("asks again when every reason in the draft came back empty", async () => {
    const reasons = draft();
    reasons.sections[0].stories[0].why_it_matters = "It affects your scripts.";
    answers({ ...page, stories: [{ ...git, why_it_matters: "" }, bun] }, { ...page, stories: [git, bun] });
    const brief = await factCheck(reasons, ctx);
    expect(fakes.state.prompts[1]).toContain("every why_it_matters is empty");
    expect(brief.sections[0].stories[0].why_it_matters).toBe(git.why_it_matters);
  });

  it("cuts what still can't be backed up, and moves the pick to a story that can", async () => {
    answers({ headline: "Git is 90% faster", stories: [{ ...git, evidence: "Git is much faster than it was before" }, { ...bun, why_it_matters: "It saves 12 hours." }] });
    const brief = await factCheck(draft(), ctx);
    expect(refs(brief)).toEqual(["HN1"]);
    expect(brief.editor_pick).toBe("HN1");
    expect(brief.headline).toBe("Bun opens a registry");
    expect(brief.sections[0].stories[0].why_it_matters).toBe("");
  });

  it("cuts the words a second reader can't find support for, and only those lines", async () => {
    answers({ ...page, take: "Git is copying a rival.", editor_note: "Read about Git.", pull_quote: "Git beat its rival.", stories: [git, bun] });
    marks = [
      { id: "take", unsupported: "copying a rival", rewrite: "Git is copying a rival 40 times over." },
      { id: "pull_quote", unsupported: "beat its rival", rewrite: "Git is close to 3.0." },
      { id: "HN0.why_it_matters", unsupported: "the default", rewrite: '""' },
      { id: "HN1.tldr", unsupported: "words that are not in the line" },
      { id: "editor_note", unsupported: "" },
    ];
    const brief = await factCheck(draft(), ctx);
    expect(brief.take).toBe("");
    expect(brief.pull_quote).toBe("Git is close to 3.0.");
    expect(brief.sections[0].stories[0].why_it_matters).toBe("");
    expect(refs(brief)).toEqual(["HN0", "HN1"]);
    expect(brief.editor_note).toBe("Read about Git.");
  });

  it("reads the lead story's paragraph too, and drops the paper's own name from the subject", async () => {
    answers({ ...page, email_subject: "Dispatcher: Git 3.0 is close", stories: [git, bun] });
    marks = [{ id: "HN0.deep_dive", unsupported: "in a week", rewrite: "Git 3.0 is close." }];
    const brief = await factCheck(draft(), { ...ctx, expand: (b) => (b.sections[0].stories[0].deep_dive = "Git 3.0 lands in a week.") });
    expect(brief.sections[0].stories[0].deep_dive).toBe("Git 3.0 is close.");
    expect(brief.email_subject).toBe("Git 3.0 is close");
  });

  it("only talks about stories that are in the paper", async () => {
    answers({ ...page, headline: "Prices are falling", take: "Cheap models win.", editor_note: "Skip the model news.", stories: [git, bun] });
    const brief = await factCheck(draft(), ctx);
    expect(fakes.state.prompts[1]).toContain("take doesn't name any story in the paper");
    expect(brief).toMatchObject({ headline: git.title, take: "", editor_note: `If you read one story today, make it “${git.title}”.` });
  });

  it("names a story where the model wrote its ref", async () => {
    answers({ ...page, editor_note: "Read HN0 before you upgrade. Use SHA256.", stories: [git, bun] });
    const brief = await factCheck(draft(), ctx);
    expect(brief.editor_note).toBe("Read “Git 2.98 clears the way for 3.0” before you upgrade. Use SHA256.");
  });

  it("runs nothing when nothing can be backed up", async () => {
    answers({ ...page, stories: [{ ...git, drop: true }, { ...bun, drop: true }] });
    await expect(factCheck(draft(), ctx)).rejects.toThrow("no story survived");
  });
});
