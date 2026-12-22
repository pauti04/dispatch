import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startHarness } from "./helpers/harness.js";

// The real app on a real Postgres. Needs TEST_DATABASE_URL (a server where a database can be
// created), e.g. TEST_DATABASE_URL=postgres://localhost/postgres npm test

const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const cron = { headers: { "x-cron-secret": "test-cron-secret" } };

// A zone where it is currently between 12:00 and 13:00, so send times never straddle midnight.
const middayZone = () => {
  const offset = 12 - new Date().getUTCHours();
  return offset === 0 ? "Etc/GMT" : `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}`;
};

describe.skipIf(!process.env.TEST_DATABASE_URL)("the app on Postgres", () => {
  let h;
  let sql;

  beforeAll(async () => {
    h = await startHarness();
    sql = h.db.sql;
    // Every brief in this suite is written by an experimental variant.
    await sql`update prompt_variants set weight = 0 where id = 'control'`;
    await sql`
      insert into prompt_variants (id, weight, template_overrides)
      values ('ships-log', 100, ${{ editor_voice_note: "Write like a ship's log." }})
    `;
  });
  afterAll(() => h?.stop());

  async function signUp(email, extra = {}) {
    const before = h.fakes.emails.length;
    const requested = await h.call("POST", "/api/auth/request", {
      body: { email, domains: ["Backend Development", "Open Source"], ...extra },
    });
    expect(requested).toMatchObject({ status: 200, data: { ok: true } });
    const link = h.fakes.emails[before].text.match(/token=([0-9a-f]+)/)[1];
    const verified = await h.call("GET", `/api/auth/verify?token=${link}`);
    expect(verified.status).toBe(200);
    const cookie = verified.headers.get("set-cookie").split(";")[0];
    return { cookie, link, user: verified.data.user };
  }

  async function signUpDue(email, sendTime = "10:00") {
    const reader = await signUp(email, { timezone: middayZone() });
    await h.call("PATCH", "/api/me", {
      cookie: reader.cookie,
      body: { send_time: sendTime, send_days: ALL_DAYS },
    });
    return reader;
  }

  const editionsOf = (userId) => sql`select * from editions where user_id = ${userId}`;
  const emailsTo = (address) => h.fakes.emails.filter((e) => [e.to].flat().includes(address));

  it("applies every migration to an empty database, once", async () => {
    expect(h.applied).toHaveLength(19);
    expect(await h.migrate({ log: () => {} })).toEqual([]);
  });

  describe("signing up", () => {
    it("keeps the profile chosen during onboarding", async () => {
      const { cookie } = await signUp("new@example.com", {
        role: "ml_engineer",
        skill_level: "expert",
        timezone: "Asia/Kolkata",
        exclude_topics: ["crypto"],
      });
      const me = await h.call("GET", "/api/me", { cookie });
      expect(me.data.user).toMatchObject({ role: "ml_engineer", skill_level: "expert", timezone: "Asia/Kolkata" });
      expect(me.data.prefs).toMatchObject({ topics: ["Backend Development", "Open Source"], exclude_topics: ["crypto"] });
    });

    it("accepts each magic link once", async () => {
      const { link } = await signUp("once@example.com");
      expect((await h.call("GET", `/api/auth/verify?token=${link}`)).status).toBe(400);
    });

    it("does not let a stranger change an existing reader's profile", async () => {
      const { cookie } = await signUp("victim@example.com", { role: "ml_engineer" });
      await h.call("POST", "/api/auth/request", { body: { email: "victim@example.com", role: "cs_student", timezone: "Asia/Tokyo" } });
      const me = await h.call("GET", "/api/me", { cookie });
      expect(me.data.user).toMatchObject({ role: "ml_engineer", timezone: "UTC" });
    });

    it("does not claim the link was sent when the email provider refuses it", async () => {
      h.fakes.failEmail = true;
      const r = await h.call("POST", "/api/auth/request", { body: { email: "bounce@example.com" } });
      h.fakes.failEmail = false;
      expect(r.data.dev_link).toContain("/verify?token=");
    });
  });

  describe("account settings", () => {
    it("rejects values that would break delivery", async () => {
      const { cookie } = await signUp("settings@example.com");
      const patch = (body) => h.call("PATCH", "/api/me", { cookie, body });
      expect((await patch({ timezone: "Mars/Olympus" })).status).toBe(400);
      // Valid to JavaScript, unknown to Postgres, where it would break the cron query for everyone.
      expect((await patch({ timezone: "+05:30" })).status).toBe(400);
      expect((await patch({ paused_until: "someday" })).status).toBe(400);
      expect((await patch({ timezone: "Europe/Berlin" })).data.user.timezone).toBe("Europe/Berlin");
    });

    it("answers instead of hanging when a query fails", async () => {
      const { signSession } = await import("../auth.js");
      const r = await h.call("GET", "/api/me", { cookie: `dispatch_session=${signSession("not-a-uuid")}` });
      expect(r).toMatchObject({ status: 500, data: { error: "something went wrong" } });
    });
  });

  describe("the morning run", () => {
    // Readers from the tests above could be due too, depending on the time of day.
    beforeAll(() => sql`update users set paused_until = now() + interval '1 day'`);

    it("needs the cron secret", async () => {
      expect((await h.call("POST", "/api/cron/dispatch")).status).toBe(401);
    });

    it("writes, sends, scores and records an edition, exactly once", async () => {
      const { user, cookie } = await signUpDue("daily@example.com");
      const first = await h.call("POST", "/api/cron/dispatch", cron);
      expect(first.data).toMatchObject({ dispatched: 1, total: 1 });

      const [edition] = await editionsOf(user.id);
      expect(edition.status).toBe("sent");
      expect(edition.edition_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(edition.data.sections.flatMap((s) => s.stories).length).toBeGreaterThanOrEqual(5);

      const email = emailsTo("daily@example.com").at(-1);
      expect(email.subject).toBe("Postgres and Rust share the front page");
      expect(email.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");

      const viewToken = email.html.match(new RegExp(`/edition/${edition.slug}\\?t=([^"]+)`))[1];
      expect((await h.call("GET", `/api/editions/${edition.slug}?t=${viewToken}`)).status).toBe(200);
      expect((await h.call("GET", `/api/editions/${edition.slug}`)).status).toBe(403);
      const archive = await h.call("GET", "/api/editions", { cookie });
      expect(archive.data.editions[0]).toMatchObject({ slug: edition.slug, edition_date: edition.edition_date });

      await expect
        .poll(async () => (await sql`select variant_id, overall from brief_scores where edition_slug = ${edition.slug}`)[0])
        .toMatchObject({ variant_id: "ships-log" });
      expect((await sql`select count(*)::int as n from usage_log where model = 'gpt-4o-mini'`)[0].n).toBeGreaterThan(0);

      expect((await h.call("POST", "/api/cron/dispatch", cron)).data.dispatched).toBe(0);
    });

    it("puts the chosen variant's instructions in the prompt", () => {
      const writerPrompts = h.fakes.prompts.filter((p) => p.includes("POOL:"));
      expect(writerPrompts.length).toBeGreaterThan(0);
      for (const p of writerPrompts) expect(p).toContain("VOICE NOTE FOR THIS EDITION: Write like a ship's log.");
    });

    it("skips readers whose send time is hours past, paused, or unsubscribed", async () => {
      await signUpDue("late@example.com", "07:00");
      const paused = await signUpDue("paused@example.com");
      await h.call("PATCH", "/api/me", {
        cookie: paused.cookie,
        body: { paused_until: new Date(Date.now() + 86_400_000).toISOString() },
      });
      const gone = await signUpDue("gone@example.com");
      const off = await h.call("POST", `/api/unsubscribe?t=${gone.user.unsubscribe_token}`);
      expect(off.data).toMatchObject({ ok: true });
      expect(await h.db.findUsersDueNow()).toEqual([]);
    });

    it("retries an edition whose email failed", async () => {
      const { user } = await signUpDue("retry@example.com");
      h.fakes.failEmail = true;
      expect((await h.call("POST", "/api/cron/dispatch", cron)).data.dispatched).toBe(0);
      expect((await editionsOf(user.id)).map((e) => e.status)).toEqual(["failed"]);

      h.fakes.failEmail = false;
      expect((await h.call("POST", "/api/cron/dispatch", cron)).data.dispatched).toBe(1);
      expect((await editionsOf(user.id)).map((e) => e.status)).toEqual(["sent"]);
    });

    it("sends the weekly digest to readers with enough editions", async () => {
      const { user } = await signUp("weekly@example.com");
      for (const daysAgo of [2, 3]) {
        await h.db.insertEdition({
          userId: user.id,
          editionDate: new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10),
          slug: `weekly-${daysAgo}`,
          data: { headline: "h", pull_quote: "Boring keeps winning.", sections: [] },
        });
      }
      expect((await h.call("POST", "/api/cron/weekly-review", cron)).data.dispatched).toBe(1);
      expect(emailsTo("weekly@example.com").at(-1).subject).toBe("Your week in databases");
    });
  });

  describe("composing on demand", () => {
    const body = { role: "software_engineer", domains: ["Backend Development"], depth: "standard" };

    it("streams the draft as it is written, then the finished brief", async () => {
      const { data } = await h.call("POST", "/api/brief/stream", { body });
      const events = [...data.matchAll(/^event: (\w+)$/gm)].map((m) => m[1]);
      expect(events[0]).toBe("start");
      expect(events.filter((e) => e === "delta").length).toBeGreaterThan(3);
      expect(events.at(-1)).toBe("complete");
      const brief = JSON.parse(data.match(/event: complete\ndata: (.+)/)[1]);
      expect(brief.variant_id).toBe("ships-log");
      expect(brief.featured_comment).toMatchObject({ author: "alice" });
    });

    it("rewrites a live draft that breaks off, instead of showing an error", async () => {
      h.fakes.cutStreamAt = 400;
      const { data } = await h.call("POST", "/api/brief/stream", { body });
      h.fakes.cutStreamAt = Infinity;
      expect(data).not.toContain("event: error");
      const brief = JSON.parse(data.match(/event: complete\ndata: (.+)/)[1]);
      expect(brief.sections.flatMap((s) => s.stories).length).toBeGreaterThan(3);
    });

    it("stops paying for a draft once the reader has left", async () => {
      h.fakes.streamDelayMs = 50;
      const reader = new AbortController();
      const res = await fetch(`${h.base}/api/brief/stream`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.9" },
        body: JSON.stringify(body),
        signal: reader.signal,
      });
      const chunks = res.body.getReader();
      let seen = "";
      while (!seen.includes("event: delta")) seen += new TextDecoder().decode((await chunks.read()).value);
      reader.abort();
      await expect.poll(() => h.fakes.streamsAborted, { timeout: 1000 }).toBe(1);
      h.fakes.streamDelayMs = 2;
    });

    it("writes today's edition on demand, once, and leaves the morning run nothing to do", async () => {
      expect((await h.call("POST", "/api/editions/today")).status).toBe(401);

      const { user, cookie } = await signUpDue("eager@example.com");
      const sentBefore = emailsTo("eager@example.com").length;
      const first = await h.call("POST", "/api/editions/today", { cookie });
      expect(first.status).toBe(200);
      const { edition } = (await h.call("GET", `/api/editions/${first.data.slug}`, { cookie })).data;
      expect(edition.status).toBe("sent");
      expect(edition.data.sections.length).toBeGreaterThan(1);

      expect((await h.call("POST", "/api/editions/today", { cookie })).data.slug).toBe(first.data.slug);
      await h.call("POST", "/api/cron/dispatch", cron);
      expect(await editionsOf(user.id)).toHaveLength(1);
      expect(emailsTo("eager@example.com")).toHaveLength(sentBefore);
    });

    it("gives a reader who skipped onboarding their role's beats, and asks again if they clear them", async () => {
      const { cookie, user } = await signUp("skipped@example.com", { domains: undefined, role: "security_pro" });
      expect((await h.call("GET", "/api/me", { cookie })).data.prefs.topics).toContain("Cybersecurity");
      await sql`update prefs set topics = '{}' where user_id = ${user.id}`;
      expect((await h.call("POST", "/api/editions/today", { cookie })).status).toBe(400);
    });

    it("recovers after a failed sample instead of caching the failure", async () => {
      h.fakes.failWriter = true;
      expect((await h.call("GET", "/api/sample")).status).toBe(500);
      h.fakes.failWriter = false;
      expect((await h.call("GET", "/api/sample")).status).toBe(200);
    });
  });

  describe("reading", () => {
    it("saves, publishes and searches stories", async () => {
      const { cookie, user } = await signUp("reader@example.com");
      const story_url = "https://example.com/hn/1";
      await h.db.insertEdition({
        userId: user.id,
        editionDate: "2026-01-05",
        slug: "reader-1",
        data: {
          headline: "Postgres day",
          sections: [{ topic: "Databases", stories: [{ ref: "HN0", title: "Postgres 19 released", tldr: "It shipped.", url: story_url, source: "hackernews" }] }],
        },
      });

      expect((await h.call("GET", "/api/me/search?q=postgres", { cookie })).data.hits[0]).toMatchObject({
        title: "Postgres 19 released",
        edition_date: "2026-01-05",
      });

      await h.call("POST", "/api/bookmarks", { cookie, body: { story_url, title: "Postgres 19 released", source: "hackernews" } });
      await h.call("PATCH", "/api/bookmarks/visibility", { cookie, body: { story_url, is_public: true } });
      await h.call("PATCH", "/api/me", { cookie, body: { handle: "reader" } });
      expect((await h.call("GET", "/p/reader")).data).toContain("Postgres 19 released");
      expect((await h.call("GET", "/api/discover/this-week")).data.stories[0]).toMatchObject({ story_url, saves: 1 });

      expect((await h.call("GET", `/api/feed/${user.unsubscribe_token}.xml`)).data).toContain("<title>Postgres day</title>");

      const team = await h.call("POST", "/api/editions/reader-1/team-share", { cookie });
      expect((await h.call("GET", `/api/editions/reader-1?team=${team.data.token}`)).status).toBe(200);
    });

    it("shares a private edition through a link that works without an account", async () => {
      const { cookie } = await signUpDue("sharer@example.com");
      await h.call("POST", "/api/cron/dispatch", cron);
      const { slug } = (await h.call("GET", "/api/editions", { cookie })).data.editions[0];

      const { token } = (await h.call("POST", `/api/editions/${slug}/team-share`, { cookie })).data;
      const page = await (await fetch(`${h.base}/share/${slug}?team=${token}`)).text();
      expect(page).toContain(`/edition/${slug}?team=${token}`);
      expect((await h.call("GET", `/api/editions/${slug}?team=${token}`)).status).toBe(200);
    });

    it("turns clicks into a reader signal, counting a story once a day", async () => {
      const { cookie, user } = await signUp("clicker@example.com");
      const click = { story_url: "https://example.com/k8s", story_source: "hackernews", story_title: "Kubernetes operators, explained" };
      for (let i = 0; i < 2; i++) await h.call("POST", "/api/track/click", { cookie, body: click });
      await expect.poll(async () => (await h.db.getReaderSignal(user.id)).top_sources).toEqual([{ source: "hackernews", n: 1 }]);
      const words = (await h.db.getReaderSignal(user.id)).top_keywords.map((k) => k.word);
      expect(words.sort()).toEqual(["explained", "kubernetes", "operators"]);
    });
  });

  it("limits requests per visitor, not per proxy", async () => {
    const hit = (path, times, ip) =>
      Promise.all(Array.from({ length: times }, () => h.call(path === "/api/health" ? "GET" : "POST", path, { ip })));
    const limited = (responses) => responses.filter((r) => r.status === 429).length;

    expect(limited(await hit("/api/health", 301, "203.0.113.7"))).toBe(1);
    expect(limited(await hit("/api/health", 1, "203.0.113.8"))).toBe(0);
    // Anything that calls the model has a tighter limit.
    expect(limited(await hit("/api/brief", 11, "203.0.113.9"))).toBe(1);
  });

  it("leaves nothing behind when an account is deleted", async () => {
    const { cookie, user } = await signUpDue("leaving@example.com");
    await h.call("POST", "/api/cron/dispatch", cron);
    await h.call("POST", "/api/bookmarks", { cookie, body: { story_url: "https://example.com/x", title: "x" } });
    await h.call("GET", "/api/invites/me", { cookie });
    await h.call("POST", "/api/interest/subscribe", { body: { publication_id: "finance", email: "leaving@example.com" } });
    expect(await editionsOf(user.id)).toHaveLength(1);

    expect((await h.call("DELETE", "/api/me", { cookie })).status).toBe(200);

    const { rows: links } = await h.db.pool.query(`
      select c.conrelid::regclass::text as tbl, a.attname as col
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and c.confrelid = 'users'::regclass`);
    expect(links.length).toBeGreaterThan(8);
    for (const { tbl, col } of links) {
      const { rows } = await h.db.pool.query(`select count(*)::int as n from ${tbl} where ${col} = $1`, [user.id]);
      expect(rows[0].n, tbl).toBe(0);
    }
    expect(await sql`select 1 from interest_list where email = 'leaving@example.com'`).toEqual([]);
  });
});
