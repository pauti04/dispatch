// Writes the public daily edition as static JSON: one brief per role, a dated archive, an RSS feed.
//
//   node scripts/publish-edition.js <output-dir> [--date YYYY-MM-DD] [--roles a,b]
//
//   <out>/index.json          newest-first list of editions, and the roles each one has
//   <out>/<date>/<role>.json  the brief
//   <out>/feed.xml            RSS, one item per edition
//
// Needs OPENAI_API_KEY. Needs no database, no email provider, and no running server.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { fetchSourcePool, generateBrief } from "../brief.js";
import { scoreBriefAsync } from "../quality.js";
import { DEFAULT_ROLE, ROLE_DEFAULTS } from "../roles.js";

const SITE_URL = process.env.SITE_URL || "https://dispatch-six-rho.vercel.app";
const CONTENT_SOURCES = ["hn", "gh", "lobsters", "arxiv", "showhn"];
const MIN_LIVE_SOURCES = 3;
const FEED_ITEMS = 30;
const AT_ONCE = 2; // roles written side by side; more than this runs into free keys' tokens-per-minute limit

const writeJson = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + "\n");

async function readIndex(outDir) {
  try {
    return JSON.parse(await readFile(join(outDir, "index.json"), "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return { editions: [] };
    throw err;
  }
}

/** Adds or replaces one edition, keeping the list newest first. */
export function mergeEdition(index, entry) {
  const editions = [entry, ...index.editions.filter((e) => e.date !== entry.date)];
  return { editions: editions.sort((a, b) => b.date.localeCompare(a.date)) };
}

const xml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderFeed(editions) {
  const items = editions
    .slice(0, FEED_ITEMS)
    .map((e) => {
      const link = `${SITE_URL}/edition/${e.date}`;
      return `    <item>
      <title>${xml(e.headline)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(e.generated_at).toUTCString()}</pubDate>
      <description>${xml(e.editor_note)}</description>
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Dispatch</title>
    <link>${SITE_URL}</link>
    <description>A daily brief on what mattered in software, and why.</description>
    <language>en</language>
${items}
  </channel>
</rss>
`;
}

export async function publishEdition({ outDir, date, roles = Object.keys(ROLE_DEFAULTS) }) {
  const pool = await fetchSourcePool();
  const live = CONTENT_SOURCES.filter((name) => pool[name].length);
  if (live.length < MIN_LIVE_SOURCES) {
    throw new Error(`only ${live.length} of ${CONTENT_SOURCES.length} sources responded (${live.join(", ") || "none"}); not publishing`);
  }

  const write = async (role) => {
    const { skill, domains } = ROLE_DEFAULTS[role];
    const brief = await generateBrief({
      endpoint: "publish",
      role,
      skillLevel: skill,
      domains,
      depth: "standard",
      sourcePool: pool,
    });
    if (brief.unread) throw new Error("the last read against the sources didn't run");
    const score = await scoreBriefAsync({ brief, variantId: brief.variant_id });
    return { role, brief: { ...brief, edition_date: date, model: process.env.OPENAI_MODEL || "gpt-4o-mini", score } };
  };

  // The default role goes first: there is no edition without it, and it leaves the day's headlines
  // embedded for the other roles, which matters on keys that count every headline as a request.
  const first = await write(DEFAULT_ROLE).catch((err) => {
    throw new Error(`the ${DEFAULT_ROLE} edition failed (${err.message}); not publishing`);
  });
  const queue = roles.filter((r) => r !== DEFAULT_ROLE);
  const done = [];
  const work = async () => {
    for (let role = queue.shift(); role; role = queue.shift()) {
      await write(role).then((r) => done.push(r)).catch((err) => console.error(`${role}: ${err.message}`));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  const written = [first, ...roles.map((role) => done.find((d) => d.role === role)).filter(Boolean)];
  const lead = first.brief;

  const dir = join(outDir, date);
  await mkdir(dir, { recursive: true });
  await Promise.all(written.map(({ role, brief }) => writeJson(join(dir, `${role}.json`), brief)));

  const archive = await readIndex(outDir);
  const earlier = archive.editions.find((e) => e.date === date)?.roles || [];
  const index = mergeEdition(archive, {
    date,
    generated_at: lead.generated_at,
    headline: lead.headline,
    editor_note: lead.editor_note,
    story_count: lead.sections.reduce((n, s) => n + s.stories.length, 0),
    section_count: lead.sections.length,
    roles: Object.keys(ROLE_DEFAULTS).filter((r) => earlier.includes(r) || written.some((w) => w.role === r)),
  });
  await Promise.all([
    writeJson(join(outDir, "index.json"), index),
    writeFile(join(outDir, "feed.xml"), renderFeed(index.editions)),
  ]);
  return { live, written, failed: new Set([DEFAULT_ROLE, ...roles]).size - written.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { date: { type: "string" }, roles: { type: "string" } },
  });
  const [outDir] = positionals;
  const date = values.date || new Date().toISOString().slice(0, 10);
  if (!outDir || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error("usage: node scripts/publish-edition.js <output-dir> [--date YYYY-MM-DD] [--roles a,b]");
    process.exit(2);
  }
  try {
    const { live, written, failed } = await publishEdition({ outDir, date, roles: values.roles?.split(",") });
    console.log(`${date}: ${written.length} editions from ${live.join(", ")}${failed ? `; ${failed} failed` : ""}`);
    for (const { role, brief } of written) {
      const s = brief.score;
      console.log(`  ${role}: ${brief.headline}${s ? ` [${s.coherence}/${s.career_relevance}/${s.voice_fidelity}]` : ""}`);
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
