import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startFakes, stubSources } from "./helpers/harness.js";

describe("publishing the public edition", () => {
  let fakes;
  let publishEdition;
  let outDir;
  let restore = () => {};
  const read = async (path) => JSON.parse(await readFile(join(outDir, path), "utf8"));

  beforeAll(async () => {
    fakes = await startFakes();
    process.env.OPENAI_BASE_URL = `${fakes.url}/v1`;
    ({ publishEdition } = await import("../scripts/publish-edition.js"));
  });
  afterAll(() => new Promise((r) => fakes.server.close(r)));

  beforeEach(async () => {
    outDir = await mkdtemp(join(tmpdir(), "dispatch-editions-"));
    fakes.state.failWriter = false;
    restore = stubSources();
  });
  afterEach(async () => {
    restore();
    await rm(outDir, { recursive: true });
  });

  it("writes a brief per role, the index and the feed", async () => {
    await publishEdition({ outDir, date: "2026-12-21" });
    const { editions } = await read("index.json");
    expect(editions).toHaveLength(1);
    expect(editions[0]).toMatchObject({ date: "2026-12-21", story_count: 6, section_count: 2 });
    expect(editions[0].roles).toHaveLength(8);
    expect((await readdir(join(outDir, "2026-12-21"))).length).toBe(8);

    const brief = await read("2026-12-21/ml_engineer.json");
    expect(brief).toMatchObject({ edition_date: "2026-12-21", role: "ml_engineer", score: { voice_fidelity: 4 } });
    expect(await readFile(join(outDir, "feed.xml"), "utf8")).toContain("/edition/2026-12-21</link>");
  });

  it("keeps the archive newest first and replaces a day that is published twice", async () => {
    const roles = ["software_engineer"];
    for (const date of ["2026-12-21", "2026-12-18", "2026-12-21"]) await publishEdition({ outDir, date, roles });
    expect((await read("index.json")).editions.map((e) => e.date)).toEqual(["2026-12-21", "2026-12-18"]);
  });

  it("publishes the roles that worked and lists only those", async () => {
    fakes.state.failWriter = (prompt) => prompt.includes("**ml_engineer**");
    const { failed } = await publishEdition({ outDir, date: "2026-12-21", roles: ["software_engineer", "ml_engineer"] });
    expect(failed).toBe(1);
    expect((await read("index.json")).editions[0].roles).toEqual(["software_engineer"]);
  });

  it("keeps a day's other roles when only some are written again", async () => {
    await publishEdition({ outDir, date: "2026-12-21", roles: ["software_engineer", "ml_engineer"] });
    await publishEdition({ outDir, date: "2026-12-21", roles: ["software_engineer"] });
    expect((await read("index.json")).editions[0].roles).toEqual(["software_engineer", "ml_engineer"]);
  });

  it("holds back a brief whose last read didn't run", async () => {
    fakes.state.failWriter = (prompt) => prompt.includes("You are the last reader");
    await expect(publishEdition({ outDir, date: "2026-12-21", roles: ["software_engineer"] })).rejects.toThrow("last read");
    expect(await readdir(outDir)).toEqual([]);
  });

  it("publishes nothing when the model or most sources are down", async () => {
    fakes.state.failWriter = true;
    await expect(publishEdition({ outDir, date: "2026-12-21" })).rejects.toThrow("not publishing");
    fakes.state.failWriter = false;
    restore();
    restore = stubSources(["hacker-news.firebaseio.com", "github.com"]);
    await expect(publishEdition({ outDir, date: "2026-12-21" })).rejects.toThrow("sources responded");
    expect(await readdir(outDir)).toEqual([]);
  });
});
