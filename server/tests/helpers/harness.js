import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import pg from "pg";

/* ─── Stand-ins for OpenAI and Resend ──────────────────────── */

function writeBrief(prompt) {
  const pool = prompt.slice(prompt.lastIndexOf("POOL:"));
  const refs = [...pool.matchAll(/^\[([A-Z]{2}\d+)\] (.+?) — http/gm)].slice(0, 6);
  const story = ([, ref, title]) => ({
    ref,
    title,
    tldr: `Summary of ${title}.`,
    why_it_matters: "Worth an hour if you run this in production.",
    hype: "deep_dive",
  });
  const stories = refs.map(story);
  return {
    headline: "Postgres and Rust share the front page",
    email_subject: "Postgres and Rust share the front page",
    editor_note: "The Postgres release is the read. Skip the rest if you are short on time.",
    editor_pick: stories[0]?.ref,
    pull_quote: "Boring databases keep winning.",
    take: "Upgrade the database before you adopt anything new.",
    featured_comment: { ref: stories[0]?.ref, text: "We moved to it last month and nobody noticed", author: "alice" },
    sections: [
      { topic: "Backend Development", stories: stories.slice(0, 3) },
      { topic: "Open Source", stories: stories.slice(3) },
    ],
  };
}

/** What the fact checker is asked about: one entry per story in the draft. */
export function storiesToCheck(prompt) {
  return [...prompt.matchAll(/^\[([A-Z]{2}\d+)\] \S+\nDRAFT TITLE: (.*)\n[\s\S]*?ARTICLE:\n"""\n([\s\S]*?)\n"""/gm)].map(
    ([, ref, title, article]) => ({ ref, title, article })
  );
}

function checkDraft(prompt) {
  const page = JSON.parse(prompt.match(/DRAFT PAGE:\n(\{[\s\S]*?\n\})/)[1]);
  const stories = storiesToCheck(prompt).map(({ ref, title, article }) => ({
    ref,
    title,
    tldr: `${title}, according to the article.`,
    why_it_matters: "Worth an hour if you run this in production.",
    action: "If you run it, read the upgrade notes first.",
    evidence: article.split(". ")[0],
    drop: false,
  }));
  return { ...page, stories };
}

function reply(prompt) {
  if (prompt.includes("You are the fact checker")) return checkDraft(prompt);
  if (prompt.includes("strict editor reviewing")) {
    return { coherence: 4, career_relevance: 5, voice_fidelity: 4, notes: "Fine." };
  }
  if (prompt.includes("3-4 sentence editorial paragraph")) {
    return { deep_dive: "The release is smaller than it looks and better than it sounds." };
  }
  if (prompt.includes("Week in Review")) {
    return {
      headline: "A week of databases",
      email_subject: "Your week in databases",
      editor_note: "Databases, mostly.",
      pull_quote: "Boring keeps winning.",
      quoted: [],
      sections: [{ topic: "Databases", stories: [{ title: "Postgres", tldr: "It shipped.", source: "week" }] }],
    };
  }
  return writeBrief(prompt);
}

const vector = (text) => {
  const v = new Array(16).fill(0.01);
  for (const ch of String(text)) v[ch.charCodeAt(0) % 16] += 1;
  return v;
};

export function startFakes() {
  const state = { prompts: [], emails: [], failEmail: false, failWriter: false, answer: null, streamDelayMs: 2, streamsAborted: 0, cutStreamAt: Infinity };
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const json = (status, data) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };

    if (req.url === "/emails") {
      if (state.failEmail) return json(422, { statusCode: 422, name: "validation_error", message: "domain not verified" });
      state.emails.push(body);
      return json(200, { id: `email-${state.emails.length}` });
    }
    if (req.url === "/v1/embeddings") {
      const data = body.input.map((text, index) => ({ object: "embedding", index, embedding: vector(text) }));
      return json(200, { object: "list", data, usage: { prompt_tokens: 100, total_tokens: 100 } });
    }
    if (req.url === "/v1/chat/completions") {
      const prompt = body.messages.map((m) => m.content).join("\n");
      state.prompts.push(prompt);
      const failing = typeof state.failWriter === "function" ? state.failWriter(prompt) : state.failWriter;
      if (failing) return json(400, { error: { message: "writer is down" } });
      const content = JSON.stringify(state.answer?.(prompt) ?? reply(prompt));
      const usage = { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 };
      if (!body.stream) return json(200, { choices: [{ message: { role: "assistant", content } }], usage });

      res.on("close", () => {
        if (!res.writableEnded) state.streamsAborted++;
      });
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (let i = 0; i < Math.min(content.length, state.cutStreamAt); i += 200) {
        if (res.destroyed) return;
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: content.slice(i, i + 200) } }] })}\n\n`);
        await new Promise((r) => setTimeout(r, state.streamDelayMs));
      }
      res.write(`data: ${JSON.stringify({ choices: [], usage })}\n\n`);
      return res.end("data: [DONE]\n\n");
    }
    json(404, { error: `unexpected ${req.method} ${req.url}` });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ state, server, url: `http://127.0.0.1:${server.address().port}` }))
  );
}

/* ─── Stand-in for the news sources ────────────────────────── */

export const articlePage = (title) =>
  `<html><body><nav>Home Pricing Docs</nav><article><h1>${title}</h1>${`<p>The team behind ${title} wrote about what changed and who has to act on it. The notes cover the upgrade in detail.</p>`.repeat(5)}</article></body></html>`;

const HN_TITLES = [
  "Postgres 19 released", "Rust in the kernel", "SQLite internals", "A faster JSON parser",
  "Notes on Raft", "Kubernetes at home", "Zig compiler progress", "The case for monoliths",
  "Debugging DNS", "Go generics revisited", "Writing a shell", "Linux scheduler changes",
];

function fakeSources(url) {
  const { hostname, pathname } = new URL(url);
  const json = (data) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });

  if (hostname === "hacker-news.firebaseio.com") {
    if (pathname.endsWith("/topstories.json")) return json(HN_TITLES.map((_, i) => i + 1));
    const id = Number(pathname.match(/item\/(\d+)/)[1]);
    if (id > 1000) return json({ id, by: "alice", text: "We moved to it last month and nobody noticed, which is the point.", type: "comment" });
    return json({ id, title: HN_TITLES[id - 1], url: `https://example.com/hn/${id}`, score: 100, descendants: 40, by: "bob", time: 1_700_000_000, kids: [1000 + id] });
  }
  const html = (body) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (pathname === "/robots.txt") return new Response("", { status: 404 });
  if (hostname === "example.com") return html(articlePage(HN_TITLES[pathname.match(/hn\/(\d+)/)?.[1] - 1] || "B-trees"));
  if (hostname === "github.com" && pathname !== "/trending") return html(articlePage("acme/widget"));
  if (hostname === "github.com") {
    return new Response(
      `<article class="Box-row"><h2><a href="/acme/widget">acme/widget</a></h2><p>A widget toolkit</p></article>`,
      { headers: { "content-type": "text/html" } }
    );
  }
  if (hostname === "lobste.rs") {
    return json([{ short_id: "abc", title: "A tour of B-trees", url: "https://example.com/btree", comments_url: "https://lobste.rs/s/abc", score: 20, comment_count: 4, tags: ["databases"] }]);
  }
  if (hostname === "hn.algolia.com") return json({ hits: [] });
  return new Response("", { status: 404 });
}

/** Sends every non-local fetch to the stand-in sources. `down` lists hosts to fail. Returns undo. */
export function stubSources(down = []) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input?.url || input);
    const { hostname } = new URL(url);
    if (hostname === "127.0.0.1") return realFetch(input, init);
    return down.includes(hostname) ? new Response("", { status: 503 }) : fakeSources(url);
  };
  return () => {
    globalThis.fetch = realFetch;
  };
}

/* ─── The real app on a throwaway database ─────────────────── */

export async function startHarness() {
  const fakes = await startFakes();
  process.env.OPENAI_BASE_URL = `${fakes.url}/v1`;
  process.env.RESEND_BASE_URL = fakes.url;

  // Always a brand-new database, so pointing this at a shared server can't touch existing data.
  const name = `dispatch_test_${randomBytes(6).toString("hex")}`;
  const adminUrl = process.env.TEST_DATABASE_URL;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`create database ${name}`);
  const dbUrl = new URL(adminUrl);
  dbUrl.pathname = `/${name}`;
  process.env.DATABASE_URL = dbUrl.toString();

  const realFetch = globalThis.fetch;
  const restoreFetch = stubSources();

  const db = await import("../../db.js");
  const { migrate } = await import("../../migrate.js");
  const applied = await migrate({ log: () => {} });
  const { app } = await import("../../server.js");
  const http = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${http.address().port}`;

  // Each call comes from its own address by default, so the per-IP limiter stays out of the way.
  let n = 0;
  const call = async (method, path, { body, cookie, headers = {}, ip } = {}) => {
    n++;
    const r = await realFetch(base + path, {
      method,
      redirect: "manual",
      headers: {
        "x-forwarded-for": ip || `10.0.${n >> 8}.${n & 255}`,
        ...(body ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: r.status, data, headers: r.headers };
  };

  return {
    base,
    fakes: fakes.state,
    db,
    migrate,
    applied,
    call,
    async stop() {
      restoreFetch();
      await new Promise((r) => http.close(r));
      await new Promise((r) => fakes.server.close(r));
      await db.pool.end();
      await admin.query(`drop database ${name} with (force)`);
      await admin.end();
    },
  };
}
