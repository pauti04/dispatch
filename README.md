<div align="center">

![Dispatch](screenshots/banner.png)

# Dispatch

**An AI-curated daily morning brief for working developers.**
Editorial voice. Career-grounded curation. A handful of stories out of about a hundred.

[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white&style=flat-square)](https://vitejs.dev)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=000&style=flat-square)](https://react.dev)
[![Tailwind](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white&style=flat-square)](https://tailwindcss.com)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white&style=flat-square)](https://expressjs.com)
[![Postgres](https://img.shields.io/badge/Postgres-any%20host-336791?logo=postgresql&logoColor=white&style=flat-square)](https://www.postgresql.org)
[![Model](https://img.shields.io/badge/model-Gemini%20or%20OpenAI-412991?style=flat-square)](#one-command-demo)
[![Resend](https://img.shields.io/badge/Resend-email-000000?style=flat-square)](https://resend.com)
[![Sentry](https://img.shields.io/badge/Sentry-observability-362D59?logo=sentry&logoColor=white&style=flat-square)](https://sentry.io)
[![PostHog](https://img.shields.io/badge/PostHog-analytics-1D4AFF?logo=posthog&logoColor=white&style=flat-square)](https://posthog.com)
[![Expo](https://img.shields.io/badge/Expo-mobile-000020?logo=expo&logoColor=white&style=flat-square)](https://expo.dev)
[![Tests](https://img.shields.io/badge/tests-137%20passing-3FB950?logo=vitest&logoColor=white&style=flat-square)](server/tests)
[![CI](https://github.com/pauti04/dispatch/actions/workflows/ci.yml/badge.svg)](https://github.com/pauti04/dispatch/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)

</div>

---

## What it looks like

> The product is a newspaper, redrawn for software: a blackletter nameplate, black ink on newsprint with one red, ruled columns, datelines, and numbered issues.

![Streaming brief generation](screenshots/streaming.gif)

*Role-first onboarding, then a brief that streams in over Server-Sent Events as it is written. Recorded in December 2026 on the local demo; the wait for the model plays at four times its real speed.*

---

## Status

- **Live:** the [public site](https://dispatch-six-rho.vercel.app) with the published editions, an archive, and the [stack check](https://dispatch-six-rho.vercel.app/stack). It runs with no backend.
- **Built and tested, not deployed:** accounts, personal editions, email delivery, audio, search, and the mobile app. They need the server in `server/`, a Postgres database, and API keys.
- **Subscribers:** none. This is a portfolio project that is ready to launch, not a launched one.

---

## Table of contents

- [Status](#status)
- [What it is](#what-it-is)
- [The annotated demo](#the-annotated-demo)
- [By the numbers](#by-the-numbers)
- [Quality bar](#quality-bar)
- [Stack](#stack)
- [Architecture](#architecture)
- [Interesting choices](#interesting-choices)
- [Local development](#local-development)
- [Documentation](#documentation)
- [Project history](#project-history)
- [Screenshots](#screenshots)

---

## What it is

Dispatch is a solo-built end-to-end product. The wedge:

| Pillar | What it means |
|---|---|
| **Editorial brand, not a SaaS dashboard** | Blackletter nameplate, condensed Caslon headlines, ruled columns, one red, issue numbering. Looks like a newspaper because it *is* a newspaper. |
| **Career-grounded curation, not entertainment-grounded** | Stories carry a "why it matters" line tied to the reader's role, unless the fact check cuts it. The month's HN "Who is hiring" thread is background for the writer. |
| **Voice over volume** | The brief picks a handful of stories out of about a hundred. *The Editor's Take* field makes the model commit to a position. The prompt carries 21 good and bad voice examples, and code checks each draft against the house rules. |
| **Read first, then write** | Every article is opened before it is written about. A second pass compares each claim with the article, and code checks the quoted passage and the numbers. |
| **Your versions, not just the news** | `/stack` takes the tools and versions you run and says which need an upgrade, by when, why, and which goes first, from public records and with no language model. |
| **Less, on purpose** | No doomscroll. No infinite feed. No ads. Five minutes, one edition per weekday, then the product is over until tomorrow. |

---

## The annotated demo

<div align="center">
<img src="screenshots/03-demo-annotated.png" alt="The annotated demo page" width="100%" />
</div>

`/demo` renders the latest public edition with callouts that explain each part of the page as you scroll: the lede, the editor's note, the editor's pick, the pull quote, and the why-it-matters line. `/today` is the same edition without the notes.

---

## By the numbers

| Metric | Count | Where to check |
|---|:---:|---|
| News sources | 5, plus the hiring thread | `server/sources.js` |
| Frontend routes | 32 | `client/src/App.jsx` |
| HTTP endpoints | 60+ | `server/server.js`, `server/routes/` |
| Database migrations | 19 | `server/migrations/` |
| Tests | 137 (113 unit, 24 on a real Postgres) | `server/tests/` |
| Models | 3 kinds | Writer and judge, embeddings, speech. Public editions use `gemini-3.5-flash-lite` and `gemini-embedding-001`; the server defaults to `gpt-4o-mini`, `text-embedding-3-small`, and `gpt-4o-mini-tts` |
| Writer prompt, before and after the pre-filter | 13,923 to 8,855 tokens (36% smaller) | counted with the `o200k_base` tokenizer on the pool for December 21, 2026, before article text was added to the prompt |
| Initial JavaScript | 66 KB gzipped | `npm run build` in `client/` |

The sources: HackerNews, GitHub Trending, Lobsters, arXiv, and Show HN. The month's "Who is hiring" thread is context for the career angle, not a source of stories.

---

## Quality bar

[CI](.github/workflows/ci.yml) runs all of this on every push and pull request:

| Check | What it covers |
|---|---|
| **Server tests** | The real Express app on a real Postgres, with stand-ins for OpenAI, Resend, and the news sites: signup, the morning run, retries, streaming, sharing, search, unsubscribe, account deletion |
| **Migrations** | Every migration against an empty database, then a script that deletes an account and looks for leftovers |
| **Accessibility** ([`audit-a11y.js`](scripts/audit-a11y.js)) | axe-core, WCAG 2.1 AA, 28 routes. Fails on any critical or serious violation |
| **Page audit** ([`audit-polish.js`](scripts/audit-polish.js)) | Title, description, social tags, console errors, and mobile overflow on 13 routes |
| **No-backend audit** ([`audit-static-only.js`](scripts/audit-static-only.js)) | 32 routes with no server: pages that need an account must say so, with no raw errors |
| **404 check** ([`check-404.js`](scripts/check-404.js)) | Unknown URLs show the 404 page |
| **Lighthouse** ([`audit-lighthouse.js`](scripts/audit-lighthouse.js)) | 6 routes. Fails below 100 for best practices or 95 for accessibility |

```bash
# Run an audit against the live site
npm ci --prefix scripts && (cd scripts && npx playwright install chromium)
node scripts/audit-a11y.js
```

---

## Stack

<table>
<tr>
<td valign="top" width="50%">

**Frontend**
- Vite + React 18 + Tailwind
- React Router, code-split per route
- Installable as a PWA
- Manufacturing Consent, Libre Caslon Condensed, Newsreader, Libre Franklin
- Server-Sent Events for streaming briefs

**Backend**
- Express on Node
- Magic-link auth via signed JWT cookies
- Per-IP + per-email rate limiting
- Sentry + PostHog observability
- One-shot Render Blueprint config

</td>
<td valign="top" width="50%">

**Database**
- Postgres 13+ on any host
- 19 migrations, one transaction each
- tsvector full-text search
- JSONB for edition data + attribution
- All FKs cascade correctly on user delete

**AI / LLMs**
- One client for OpenAI or Gemini, chosen by environment variables
- Writer, judge, and deep-dive calls with a rate limiter
- Embeddings pre-filter
- Audio from OpenAI, or the browser's own voice
- Weighted prompt variants, compared by judge score
- LLM-as-judge scoring → `brief_scores`

</td>
</tr>
<tr>
<td valign="top">

**Email + delivery**
- Resend with table-based HTML
- Plain-text fallback for every template
- One-click unsubscribe headers
- Hourly job sends at each reader's local time
- One edition per reader per day, enforced by the database
- Failed sends are retried

</td>
<td valign="top">

**Mobile + extension**
- Expo (React Native) — magic-link auth, brief screen, Expo push
- Chrome MV3 new-tab extension that shows the public edition
- Slack OAuth + daily channel poster

</td>
</tr>
</table>

---

## Architecture

```
  PUBLIC EDITION, no server
  ┌──────────────────────┐   commits JSON   ┌───────────────────┐   fetched by   ┌──────────────┐
  │ GitHub Actions       │ ───────────────► │ `editions` branch │ ─────────────► │ the site     │
  │ weekdays, 10:30 UTC  │                  │ index, one file   │                │ (Vercel),    │
  │ publish-edition.js   │                  │ per role, RSS     │                │ extension    │
  └──────────┬───────────┘                  └───────────────────┘                └──────────────┘
             │
             ▼
  THE EDITOR (server/brief.js), shared by both paths
  fetch sources ► merge duplicates ► moderate ► rank by beat ► read articles ► write ► check facts ► judge
             ▲
             │
  ┌──────────┴───────────┐                  ┌───────────────────┐
  │ Express server       │ ◄──────────────► │ Postgres          │
  │ accounts, streaming, │                  └───────────────────┘
  │ hourly morning run   │ ───────────────► Resend (email), Expo push, Slack
  └──────────────────────┘
  PERSONAL EDITIONS, needs the server
```

---

## Interesting choices

### The editor's voice is enforced, not requested

The prompt carries 21 good and bad examples of how the editor should sound, and a field called "The Editor's Take" that makes the model commit to a position. Then plain code ([`brief-check.js`](server/brief-check.js)) checks the draft: no banned phrases, no exclamation marks, no lines copied from the prompt's own examples. A draft that fails goes back once with the list of problems, and the better of the two runs.

### It has to read the article first

An earlier version wrote from headlines and scores, and called a Git release with breaking changes ahead "standard maintenance". Now [`articles.js`](server/articles.js) opens every linked page before the writing starts, respecting robots.txt, and a story whose page can't be read is left out. Then [`fact-check.js`](server/fact-check.js) runs a second pass that must quote the passage behind each story. Code confirms the passage is in the article and that no number was made up. A third read marks words the sources don't support, and those lines are repaired or cut. What can't be supported doesn't run, and a day with one real story gets a one-story edition.

### Quotes have to be real

An edition can feature a comment from the discussion under the commenter's name. The model is not trusted with that: the quote runs only if it matches what that person wrote in the thread.

### Rank first, write second

The day's stories are ranked against the reader's beats with `text-embedding-3-small`, and only the closest 30 go into the writer's prompt. That made the prompt 36% smaller on the pool measured above, and leaves more room for the text of each article. If the embeddings call fails, the writer gets the whole pool and the brief still ships.

### The stack check uses no model

[`stack.js`](client/src/lib/stack.js) reads a list, a `package.json`, a `composer.json`, or a lockfile, and looks each version up in endoflife.date, OSV.dev, npm, PyPI, and Packagist from the reader's own browser. It turns 41 advisories against one package into one line, "Upgrade Next.js 15.2.0 to 15.5.31", and looks up the target too, so a fix with a hole of its own is not the advice. Whatever it could not check, it lists as not checked.

[`upgrade-order.js`](client/src/lib/upgrade-order.js) then works out how the upgrades fit together. Tools publish which versions of each other they support: Laravel 12 takes PHP 8.2 to 8.5, and Laravel 13 needs 8.3 or newer. So for Laravel 12 on PHP 8.2 it says PHP 8.5, not the newer 8.6, and puts PHP ahead of Laravel 13. [`check-upgrade-order.js`](scripts/check-upgrade-order.js) tests that by following the advice on random stacks built from the real support tables, in every order it allows. Over 1,200 stacks that work today, none of the 2,938 steps broke a pair of tools that worked. The earlier version, which judged each tool alone, broke one in 40% of its steps.

### Cross-source deduplication

The same story often shows up on HN, Lobsters, and GitHub Trending. URLs are reduced to a canonical form, so it becomes one card with links to each discussion.

### A second model keeps score

Every brief is scored from 1 to 5 on coherence, career relevance, and voice by a second model call. Scores are stored with the prompt variant that wrote the brief, so two versions of the prompt can be compared. There is no significance test and nothing is promoted automatically.

### Streaming over a POST

`/api/brief/stream` sends the draft as Server-Sent Events while it is written. `EventSource` can only make GET requests, so the client parses the event stream from a `fetch` body. When the reader leaves, the server cancels the OpenAI call.

### Sign-in without a sessions table

A magic link sets a signed token in an HTTP-only cookie. No passwords, no sessions table, no reset flow.

---

## Local development

### One-command demo

Runs everything on your machine: a database, the API, and the site. It needs Node 20+, Postgres installed, and one API key. A [free Gemini key](https://aistudio.google.com/apikey) is enough.

```bash
GEMINI_API_KEY=... scripts/demo.sh     # http://localhost:5173
```

Sign up with any address; the sign-in link appears on the page, and every email lands in a local mailbox at `/api/outbox`. "Read today's edition now" on the account page writes a personal edition from today's stories. Sign in as `editor@dispatch.test` for the admin dashboard. [`docs/demo-script.md`](docs/demo-script.md) is a five-minute walkthrough.

### Piece by piece

The site alone needs nothing but Node 20 or newer:

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

For accounts, personal editions, and email, run the server too. It needs a Postgres database and an API key: [OpenAI](https://platform.openai.com) with credit, or Gemini through [`scripts/use-gemini.sh`](scripts/use-gemini.sh). A [Resend](https://resend.com) key is optional.

```bash
cd server
cp .env.example .env   # fill in DATABASE_URL, OPENAI_API_KEY, JWT_SECRET, CRON_SECRET
npm install
npm run migrate
npm run dev            # http://localhost:5180
```

> With `RESEND_API_KEY` unset, `/api/auth/request` returns the magic link in the response, so you can sign in without email.

```bash
# Tests. Without TEST_DATABASE_URL the Postgres ones are skipped.
TEST_DATABASE_URL=postgres://localhost/postgres npm test --prefix server

# Write an edition to a folder. For a Gemini key, run `. scripts/use-gemini.sh` first.
node server/scripts/publish-edition.js ./out
```

---

## Documentation

| Doc | What it covers |
|---|---|
| `docs/demo-script.md` | What to show, in what order, in five minutes |
| `docs/deploy.md` | Turning on the daily edition, then deploying the full stack |
| `docs/day-8-verification.md` | Half-built surface (Mobile / Slack / Audio / Extension) verification checklist |
| `docs/day-10-staging.md` | Staging deploy runbook + cron load test |
| `docs/day-14-cutover.md` | 50-checkbox sign-off before prod cutover |
| `docs/email-domain.md` | Custom-domain DKIM/SPF/DMARC walkthrough for Resend |
| `docs/voice-scoring.md` | The daily editor-voice scoring habit |
| `docs/show-hn-launch.md` | Pre-written Show HN post + likely-comment replies + launch-morning checklist |
| `docs/co-mention-targets.md` | 15-newsletter outreach list with personalized DM drafts |
| `docs/resume-blurb.md` | Resume copy, with the evidence behind each claim |
| `docs/video-walkthrough.md` | 90-second screen-recording script |

---

## Project history

Built in waves. Some of the early sources and share targets have since been removed; the [changelog](https://dispatch-six-rho.vercel.app/changelog) has the dates.

<details>
<summary><b>Click to expand the wave-by-wave history</b></summary>

| Wave | Theme | Highlight |
|---|---|---|
| **A** | Content quality | 6 sources + cross-source dedup + hype tags + community takes |
| **B** | UX polish | Streaming SSE generation, PWA, mobile pass |
| **C** | Depth + retention | Archive, bookmarks, Sunday Week-in-Review, callbacks |
| **D** | Distribution | OG images, RSS, invites, share landing |
| **E** | Personal depth | Audio editions, custom topics, beat weights, vacation mode, skills-trending |
| **F** | Editorial depth | Featured comment from HN, editor's-pick deep-dive, weekly Quoted, Letters |
| **G** | Adaptive learning | Click tracking, per-user relevance refinement, send-time optimization |
| **H** | Growth + virality | Beat SEO pages, story OG, referral leaderboard, browser extension |
| **I** | Platform reach | Cross-pub teasers, team share links, Dispatch Reports, Expo mobile scaffold |
| **J** | Quality + cost | Embeddings pre-filter, LLM-as-judge, A/B variants, cost dashboard, moderation |
| **K** | New growth surfaces | Public bookmark profiles, full-text search, Discover feed, Slack OAuth, push |
| **L** | Polish | Real Privacy/Terms, mobile nav drawer, reading progress, keyboard shortcuts, microcopy |
| **M** | Launch polish | Annotated /demo, manifesto, press kit, simpler navigation |
| **N** | Production hardening | Sentry + PostHog + UTM, cost alerts, OpenAI timeouts, welcome email, The Editor's Take, account-deletion E2E test |
| **N+** | Polish + features | Lazy-load PostHog, sitemap+robots, admin dashboard, founder note, per-beat RSS, Bluesky+Mastodon share |

</details>

---

## Screenshots

<table>
<tr>
<td width="50%">
<a href="screenshots/01-landing.png"><img src="screenshots/01-landing.png" alt="Landing" /></a>
<p align="center"><em>Landing</em></p>
</td>
<td width="50%">
<a href="screenshots/03-demo-annotated.png"><img src="screenshots/03-demo-annotated.png" alt="Annotated demo" /></a>
<p align="center"><em>/demo — editorial callouts teach the craft</em></p>
</td>
</tr>
<tr>
<td>
<a href="screenshots/05-try-onboarding.png"><img src="screenshots/05-try-onboarding.png" alt="Onboarding" /></a>
<p align="center"><em>Role-first onboarding (needs the server)</em></p>
</td>
<td>
<a href="screenshots/02-landing-anatomy.png"><img src="screenshots/02-landing-anatomy.png" alt="Anatomy" /></a>
<p align="center"><em>Three-pillar anatomy — Lede, Pick, Pull Quote</em></p>
</td>
</tr>
<tr>
<td>
<a href="screenshots/06-manifesto.png"><img src="screenshots/06-manifesto.png" alt="Manifesto" /></a>
<p align="center"><em>/manifesto — six tenets, 90-second read</em></p>
</td>
<td>
<a href="screenshots/07-press-kit.png"><img src="screenshots/07-press-kit.png" alt="Press kit" /></a>
<p align="center"><em>/press — one-pager for press/recruiters</em></p>
</td>
</tr>
<tr>
<td>
<a href="screenshots/08-changelog.png"><img src="screenshots/08-changelog.png" alt="Changelog" /></a>
<p align="center"><em>/changelog — what shipped, and when</em></p>
</td>
<td>
<a href="screenshots/11-archive.png"><img src="screenshots/11-archive.png" alt="Archive" /></a>
<p align="center"><em>/archive — every public edition</em></p>
</td>
</tr>
<tr>
<td>
<a href="screenshots/00-showcase.png"><img src="screenshots/00-showcase.png" alt="Showcase" /></a>
<p align="center"><em>/showcase — the portfolio page itself</em></p>
</td>
<td>
<a href="screenshots/04-demo-callout.png"><img src="screenshots/04-demo-callout.png" alt="Demo callout" /></a>
<p align="center"><em>/demo — editorial callouts mid-scroll</em></p>
</td>
</tr>
</table>

### Mobile

<div align="center">
<table>
<tr>
<td><img src="screenshots/09-landing-mobile.png" alt="Mobile landing" width="280" /></td>
</tr>
</table>
</div>

---

<div align="center">

### Built by [@pauti04](https://github.com/pauti04)

*The wire, edited.*

</div>
