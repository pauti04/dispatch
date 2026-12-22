# Deploy playbook

Two separate steps. Part A turns on the daily public edition and needs no server. Part B adds accounts, personal editions, and email.

---

# Part A: the daily public edition

A scheduled GitHub Action writes the edition each weekday and commits it to the `editions` branch. The site, the RSS feed, and the browser extension read it from there.

1. **Get a key.** A free [Gemini key](https://aistudio.google.com/apikey) covers it: a run is about 40 requests, and the free tier allows 15 a minute, so it takes about five minutes. An OpenAI key works too, if the account has credit.
2. **Add the key to GitHub:** repository → Settings → Secrets and variables → Actions → New repository secret, named `GEMINI_API_KEY` (or `OPENAI_API_KEY`).
3. **Run it once by hand:** Actions → Daily edition → Run workflow. The first run creates the `editions` branch, starting from the editions bundled in `client/public/editions/`. Without the secret it still creates the branch, but writes no edition.
4. **Deploy the site** if you have not since the branch was created:
   ```bash
   cd client
   npx vercel --prod
   ```

After that it runs on weekdays at 10:30 UTC. New editions appear without redeploying the site. GitHub can start scheduled runs late, and turns them off after 60 days without activity in a public repository.

If a run fails, the site keeps showing the last edition. The job refuses to publish when fewer than three sources respond.

---

# Part B: accounts, personal editions, email

You need a Postgres database, a Resend account with a verified domain, and somewhere to run the server. Render's free web service works to start with; its cron jobs [cost at least $1 a month each](https://render.com/docs/cronjobs).

## 0. Prerequisites

- [ ] GitHub repo pushed (Render builds from GitHub)
- [ ] Node 20+ locally (for the smoke test before deploying)
- [ ] An OpenAI API key with credit on it
- [ ] A domain you control, for sending email

---

## 1. Neon (Postgres), 5 min

Any Postgres 13+ works. With Neon:

1. Go to [neon.tech](https://neon.tech) and sign up
2. Create a project named `dispatch`, in a region close to you
3. **Connection Details** → copy the **pooled** connection string (it contains `-pooler`)
4. Change `sslmode=require` to `sslmode=verify-full` in it

**Sanity check:**
```bash
cd server
DATABASE_URL="postgres://...?sslmode=verify-full" npm run migrate
```
Expected: `applied: 001_init.sql` through `019_founder_notes.sql`. Running it again applies nothing.

---

## 2. Resend (email), 5 min plus DNS

1. Go to [resend.com](https://resend.com) and sign up
2. **API Keys** → create one named `dispatch-prod`
3. **Domains** → add yours and create the DNS records it lists. [`email-domain.md`](email-domain.md) walks through it.

Until a domain is verified, Resend's shared sender (`onboarding@resend.dev`) [only delivers to your own address](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain). That is enough to test with, but nobody else will get a sign-in link.

---

## 3. OpenAI

Check that the account has credit, and set a monthly budget limit. Don't use a free Gemini key for real readers: Google may use free-tier requests to improve its products, and the privacy page names OpenAI. No per-user cost has been measured yet: watch `/api/admin/cost` for the first days.

---

## 4. Local smoke test before deploying, 10 min

```bash
# server/.env — fill in EVERY required var from .env.example
DATABASE_URL=postgres://...?sslmode=verify-full   # from step 1
RESEND_API_KEY=re_...                              # from step 2
OPENAI_API_KEY=sk-...                              # your key
JWT_SECRET=$(openssl rand -hex 32)
CRON_SECRET=$(openssl rand -hex 32)
APP_URL=http://localhost:5173
FROM_EMAIL="Dispatch <onboarding@resend.dev>"
ADMIN_EMAILS=your@email.com
```

Then:

```bash
cd server
npm install
npm run migrate          # idempotent — re-running is safe
npm run dev              # http://localhost:5180

# new terminal
cd client
npm install
npm run dev              # http://localhost:5173
```

End-to-end test (clicking through):

- [ ] Open `http://localhost:5173/` → landing renders, hero says "Reading HackerNews is a part-time job"
- [ ] Open `/demo` → the latest public edition, with notes
- [ ] Open `/try` → pick role + skill + beats → click Generate → brief streams in
- [ ] Open `/signup` → enter your real email → check inbox for magic link
- [ ] Click the magic link → lands on `/account` with you signed in
- [ ] On `/account` → set send time, click **Send me a test edition** → email arrives
- [ ] In `/account` → click your edition link from the email → renders at `/edition/...`
- [ ] Footer **Unsubscribe** link → confirms → re-check `/account` shows paused
- [ ] Manual cron:
  ```bash
  curl -X POST -H "x-cron-secret: $CRON_SECRET" http://localhost:5180/api/cron/dispatch
  ```
  Returns `{"dispatched": N}`. With your test user, `N` should be 0 if you already got today's edition (idempotent) or 1 if not.

If all 9 pass: ship it. If any fail: fix locally first — deploy debugging is slower.

---

## 5. Render (backend and cron), 15 min

The quickest way is **New +** → **Blueprint**, which reads [`render.yaml`](../render.yaml) and creates everything below. By hand:

### 5a. Web Service

1. Go to [render.com](https://render.com) → sign in (GitHub)
2. **New +** → **Web Service** → connect this repo
3. Settings:
   - **Name:** `dispatch-server`
   - **Root Directory:** `server`
   - **Runtime:** Node
   - **Build Command:** `npm install && npm run migrate`
   - **Start Command:** `node server.js`
   - **Instance Type:** Free
4. **Environment** tab → add all the vars from your local `.env`. Critical: `APP_URL` should point at your *Vercel* URL (you'll know it after step 6 — `https://dispatch-six-rho.vercel.app` for the current one).
5. **Create Web Service** → wait for the first deploy (~3 min)
6. Once live, copy the URL (e.g. `https://dispatch-server.onrender.com`) — you need it for Vercel

**Sanity check:** `curl https://dispatch-server.onrender.com/api/health` → `{"ok":true}`

### 5b. Cron jobs

Two, both with `CRON_SECRET` set to the same value as the web service:

| Name | Schedule (UTC) | Command |
|---|---|---|
| `dispatch-cron-hourly` | `0 * * * *` | `curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://dispatch-server.onrender.com/api/cron/dispatch` |
| `dispatch-cron-weekly` | `0 9 * * 0` | `curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://dispatch-server.onrender.com/api/cron/weekly-review` |

The hourly job picks up readers for three hours after their send time, so one late or failed run does not lose an edition.

---

## 6. Vercel (frontend), 5 min

The sign-in cookie only works when the site and the API share an address, so have Vercel pass the server's paths through instead of calling Render from the browser.

1. In `client/vercel.json`, add these before the last rewrite, with your Render address:
   ```json
   { "source": "/api/:path*", "destination": "https://dispatch-server.onrender.com/api/:path*" },
   { "source": "/share/:path*", "destination": "https://dispatch-server.onrender.com/share/:path*" },
   { "source": "/story/:path*", "destination": "https://dispatch-server.onrender.com/story/:path*" },
   { "source": "/beats/:path*", "destination": "https://dispatch-server.onrender.com/beats/:path*" },
   { "source": "/reports/:path*", "destination": "https://dispatch-server.onrender.com/reports/:path*" },
   { "source": "/p/:path*", "destination": "https://dispatch-server.onrender.com/p/:path*" },
   ```
2. Set `VITE_API_URL=same-origin` in the Vercel project's environment variables
3. Deploy with `npx vercel --prod` from `client/`
4. Set `APP_URL` on Render to the site's address

This part has not been run on real hosts yet, so check the streaming brief on `/try` first.

---

## 7. Final smoke test on live URLs — 5 min

Run the same 9 clicks from step 4, but against the live URLs. One additional check:

- [ ] Confirm the email's "View in browser" link works (your Vercel URL)
- [ ] Confirm magic-link emails point at your *Vercel* URL, not localhost

If everything's green: you're shipped.

---

## 8. Post-launch checklist (first 48 hours)

- [ ] Monitor Render logs for unhandled rejections (`grep unhandledRejection`)
- [ ] Watch the OpenAI dashboard and write down the cost per edition
- [ ] After 24h, hit `/api/admin/cost` (gated by your `ADMIN_EMAILS`) — should match OpenAI dashboard
- [ ] After 48h, check the cron is firing on time — `editions` table should have one row per active user per weekday

---

## Troubleshooting

**A migration fails**
Each migration runs in a transaction, so a failed one leaves nothing behind. Fix the cause and run `npm run migrate` again.

**Render web service sleeps after inactivity**
Free tier behavior — first request after sleep takes ~30s. Fine for the cron and OG-image traffic; not great for synchronous SSE. Upgrade to Starter ($7/mo) when you start sending real briefs to real subscribers.

**Magic links go to spam**
Check the DKIM, SPF, and DMARC records in [`email-domain.md`](email-domain.md).

**Magic links never arrive for anyone but you**
The sending domain is not verified in Resend. See step 2.

**Cost spikes**
Most likely the embedding pre-filter is disabled or `BRIEF_PREFILTER_TOPN` is too high. The default is 30. Drop to 20 if the cost is still high.

**`/api/sample` returns "Couldn't load today's sample"**
The API key is missing, invalid, or out of credit. Check the server logs.
