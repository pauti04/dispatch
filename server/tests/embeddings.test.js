import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.hoisted(() => vi.fn());
vi.mock("openai", () => ({ default: class { embeddings = { create }; } }));

import { prefilterPoolByBeats } from "../embeddings.js";

const cluster = (title) => ({ primary: { kind: "hn", ref: title, item: { title } }, refs: [] });
const titles = (clusters) => clusters.map((c) => c.primary.item.title);

// Two dimensions are enough: how much a text is about databases, and how much about cooking.
const embed = async ({ input }) => ({
  data: input.map((text) => ({ embedding: [/database|postgres|sql/.test(text) ? 1 : 0.1, /cook|recipe/.test(text) ? 1 : 0.1] })),
  usage: {},
});

describe("prefilterPoolByBeats()", () => {
  beforeEach(() => {
    create.mockReset().mockImplementation(embed);
  });

  it("keeps the clusters closest to the reader's beats", async () => {
    const pool = ["cook a stew", "postgres tuning", "recipe apps", "sql joins", "cooking with gas"].map(cluster);
    const kept = await prefilterPoolByBeats({ clusters: pool, domains: ["database engineering"], topN: 2 });
    expect(titles(kept).sort()).toEqual(["postgres tuning", "sql joins"]);
  });

  it("makes no API call when there is nothing to cut", async () => {
    const pool = [cluster("a"), cluster("b")];
    expect(await prefilterPoolByBeats({ clusters: pool, domains: ["Backend"], topN: 30 })).toBe(pool);
    expect(await prefilterPoolByBeats({ clusters: pool, domains: [], topN: 1 })).toBe(pool);
    expect(create).not.toHaveBeenCalled();
  });

  it("after a failure part-way, only asks for what it is still missing", async () => {
    const pool = Array.from({ length: 80 }, (_, i) => cluster(`half-cached story ${i}`));
    const ask = () => prefilterPoolByBeats({ clusters: pool, domains: ["half-cached beat"], topN: 5 });
    create.mockImplementation(async (req) => {
      if (req.input.includes("half-cached story 60")) throw Object.assign(new Error("over quota"), { status: 401 });
      return embed(req);
    });
    expect(await ask()).toBe(pool);

    create.mockReset().mockImplementation(embed);
    expect(await ask()).toHaveLength(5);
    expect(create.mock.calls.map(([req]) => req.input.length)).toEqual([30]);
  });

  it("falls back to the full pool when the API fails", async () => {
    create.mockRejectedValue(Object.assign(new Error("invalid key"), { status: 401 }));
    const pool = Array.from({ length: 8 }, (_, i) => cluster(`uncached story ${i}`));
    expect(await prefilterPoolByBeats({ clusters: pool, domains: ["uncached beat"], topN: 2 })).toBe(pool);
  });
});
