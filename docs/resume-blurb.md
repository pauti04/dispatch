# Resume copy for Dispatch

Corrected on December 21, 2026. The version from August 2026 said every number was verified, and several were not. If you used it, see [What changed](#what-changed) and fix your resume.

**Links**
- Live site: <https://dispatch-six-rho.vercel.app/showcase>
- Source: <https://github.com/pauti04/dispatch>

---

## Title line

```
Dispatch: AI-written daily brief for software developers        Live | Code
Solo project · 2026
React · Express · PostgreSQL · LLM APIs (Gemini, OpenAI) · GitHub Actions · Expo
```

List it under Projects. It has no users, revenue, or company behind it, so it does not belong under Work Experience, and "Founder" invites questions it can't answer yet.

## Four bullets

```
• Built a full-stack product that reads 5 developer news sources, removes duplicates, and
  writes a role-specific brief with an LLM (Gemini or OpenAI); React site, Express and PostgreSQL
  backend, Expo mobile app, and Chrome extension.

• Put guardrails around the model: it writes from article text, not headlines; a second pass must quote
  the passage behind each story, and code rejects passages and numbers that are not in the
  article. Quoted comments must match the original thread.

• Built a dependency checker that runs in the browser, turns public support and security records
  into one upgrade instruction per tool, and orders the upgrades so none breaks another: 0 broken
  steps in 2,938 simulated on 1,200 random stacks, against 40% before.

• Wrote 140 tests, 24 of them running the real app on PostgreSQL, covering signup,
  scheduled delivery, retries, streaming, and account deletion.
```

Add this to the last bullet once the new CI workflow has passed on GitHub:

```
  GitHub Actions runs them on every push with accessibility and Lighthouse checks.
```

## Two bullets

```
• Built a full-stack app that turns 5 developer news sources into a role-specific daily
  brief with an LLM: React, Express, PostgreSQL, streaming output, magic-link
  sign-in.

• Added guardrails (claims checked against the source article, quote verification, style
  checks) and 140 tests, 24 of them running the real app on PostgreSQL.
```

## One line

```
Dispatch: AI-written daily brief for developers. React, Express, PostgreSQL, Gemini.
```

## LinkedIn or portfolio

```
Dispatch is a daily brief for software developers, written by an AI editor. It reads
HackerNews, GitHub Trending, Lobsters, arXiv, and Show HN, merges duplicates, ranks what is
left for the reader's role, and writes a short edition that says why each story matters.

The part I found most interesting was not trusting the model. It has to open each article
before writing about it, and a second pass has to quote the passage behind every story. Code
then checks that the passage is really there. A quoted comment runs only if that person
really wrote it.

It also has a stack check: list the tools and versions you run, and it tells you which need
an upgrade, by when, why, and which has to go first.

I built it alone: a React site, an Express and PostgreSQL backend, a mobile app, and a
Chrome extension. The public site is live. Accounts and email are built and tested but not
open to readers yet.
```

---

## Interview notes

**Tell me about it.** "It is a daily brief for developers, written by a language model. It reads five sources, merges duplicates, ranks stories for your role, and writes a short edition. The public site is live. Personal email editions are built and tested, but I have not launched them, so there are no users yet."

**What was hard?** "Making it trustworthy. I came back after a few months and found that things I thought worked did not. The migration script called a function the database driver does not have, so migrations could never run. The email library returns errors instead of throwing, so failed sends were recorded as sent. My unit tests passed the whole time because they mocked the parts that were broken. I replaced them with tests that run the real app on a real database, then put the old bugs back one at a time to confirm the tests caught them."

**What did real output teach you?** "The first real edition had two lines copied word for word from the examples in my prompt, stated as if they were news, and the judge model gave it 5, 5, and 4 out of 5. So I added a check that catches copied phrases, and rewrote the examples around things that will never be in the news, like Token Ring. A later edition called a Git release 'standard maintenance' when the article listed breaking changes on the way. The model had only seen the headline. Now it reads the article, and a second pass has to prove each claim from it."

**How do you know the output is good?** "Four layers. Rules a program can check, like banned phrases and copied lines. A pass that has to quote the article behind each story, with code checking the passage and the numbers. Quote verification against the thread. Then a second model scoring coherence, relevance, and voice. The scores help compare prompts, but they are a model's opinion, not a measure of what readers think."

**What would you do differently?** "Put it in front of readers earlier, and test against real services from the start."

Say only what is true for you. The December 2026 fixes and tests behind the "what was hard" answer were written with Claude Code, so read that code and be ready to explain it before you tell the story, and say how you worked if you are asked.

---

## Evidence

| Claim | How to check |
|---|---|
| 5 news sources | `fetchSourcePool` in `server/brief.js`; the hiring thread is context only |
| 140 tests, 24 on Postgres | `TEST_DATABASE_URL=... npm test` in `server/` |
| Claims checked against the article | `server/articles.js`, `server/fact-check.js`, and their tests |
| Dependency checker | `client/src/lib/stack.js`, `client/src/lib/upgrade-order.js`, `server/tests/stack.test.js`, `node scripts/check-upgrade-order.js 21 300` (seeds 21 to 24), and `/stack` on the live site |
| 36% smaller prompt (no longer in the bullets) | Describes the prompt before article text was added: 13,923 tokens with every story, 8,855 with the top 30. Counted once with the `o200k_base` tokenizer on the stories for December 21, 2026. It is prompt size, not total cost |
| Rule checks and one rewrite | `generateBrief` in `server/brief.js`, `server/brief-check.js`. The streaming endpoint skips the rewrite |
| Quote verification | `isRealComment` in `server/brief-check.js` |
| Every brief scored | `scoreBriefAsync` calls in `server/` |
| 21 prompt examples | `buildPrompt` in `server/brief.js`: 10 bad, 11 good |
| 66 KB initial JavaScript | `npm run build` in `client/`, gzipped size of the `index` chunk |

## What changed

| The old version said | What is true |
|---|---|
| Pre-filter cut OpenAI cost about 70% | Never measured. The prompt is 36% smaller |
| About $15 a month at 100 users | An estimate, never measured. There are no users |
| Reads eight sources | Five. Reddit and Layoffs.fyi had stopped working and are gone |
| 25-example prompt | 21 |
| A/B testing with statistical sign-off | Variants are compared by average score. There is no statistical test |
| Lighthouse enforced in CI on every push | It was a script run by hand. It is in the new CI workflow |
| Every CTA metric improved | No such data exists |
| "The first six months of prompts" | The first commit was May 19, 2026 |
| Top 20 stories go to the writer | Top 30 |
| Embeddings ran locally | They are an OpenAI API call |

## Do not claim

- Users, subscribers, revenue, funding, or a team. There are none.
- Cost savings in dollars or percent, until `usage_log` has real data.
- That email delivery is live.
