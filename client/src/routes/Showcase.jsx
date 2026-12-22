import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { REPO_URL } from "../lib/site.js";

/** The page a resume links to: what Dispatch is, what was built, and how. Every number here is checkable in the repo. */
export default function Showcase() {
  return (
    <>
      <PageMeta
        title="Showcase · about this project"
        description="An AI-curated daily morning brief for working developers — built from scratch as a portfolio piece. Editorial voice, career-grounded curation, one developer."
      />
      <Masthead subscript="A portfolio project · built from scratch" />
      <main id="main" tabIndex={-1} className="max-w-6xl mx-auto px-6 py-12">
        {/* Pitch */}
        <section className="text-center max-w-3xl mx-auto mb-16">
          <p className="eyebrow mb-3">A morning newspaper, redrawn for software</p>
          <h2 className="font-display text-4xl md:text-6xl text-ink leading-[1.05] mb-5">
            Dispatch is an AI-curated daily brief for working developers — written by an editor that actually read the wires.
          </h2>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed">
            A solo-built end-to-end product: editorial landing, role-first onboarding, streaming brief generation,
            magic-link auth, daily cron delivery, audio editions, mobile + extension, and a real publication's
            voice — held together by an AI editor that picks a handful of stories out of about a hundred.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap mt-8">
            <Link to="/today" className="btn-primary">Read the latest edition →</Link>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost"
            >
              View source on GitHub
            </a>
          </div>
        </section>

        <hr className="rule-heavy mb-16" />

        {/* By the numbers */}
        <section className="mb-20">
          <p className="eyebrow text-center mb-3">By the numbers</p>
          <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-10">
            What was built.
          </h3>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <Stat n="5" label="news sources" sub="HN, GitHub, Lobsters, arXiv, Show HN, plus the hiring thread" />
            <Stat n="31" label="frontend routes" sub="Vite + React + Tailwind" />
            <Stat n="60+" label="HTTP endpoints" sub="Express + signed-cookie auth" />
            <Stat n="19" label="database migrations" sub="Run against real Postgres in CI" />
            <Stat n="84" label="server tests" sub="23 of them run the app on real Postgres" />
            <Stat n="3" label="kinds of model" sub="Writing and judging, embeddings, speech" />
            <Stat n="3" label="surfaces" sub="Web, mobile (Expo), browser extension" />
            <Stat n="36%" label="smaller prompts" sub="13,923 tokens down to 8,855 with the pre-filter" />
          </div>
        </section>

        <hr className="rule-heavy mb-16" />

        {/* Visual tour */}
        <section className="mb-20">
          <p className="eyebrow text-center mb-3">A visual tour</p>
          <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-10">
            The product, in screenshots.
          </h3>

          <Shot
            src="/screenshots/01-landing.jpg"
            caption="The landing page is a front page: the pitch as the banner headline, over real stories from the latest edition."
          />
          <Shot
            src="/screenshots/03-demo-annotated.jpg"
            caption="The annotated /demo — a real edition wrapped in callouts that explain each part of the page as you scroll."
          />
          <Shot
            src="/screenshots/05-try-onboarding.jpg"
            caption="Role-first onboarding — pick a role, a skill level, and beats. With the backend running, the brief then streams in over Server-Sent Events as it is written."
          />
          <Shot
            src="/screenshots/02-landing-anatomy.jpg"
            caption="Three-pillar anatomy — Lede, Editor's Pick, Pull Quote. The section started with six cards and was cut to three."
          />
          <Shot
            src="/screenshots/06-manifesto.jpg"
            caption="/manifesto — six things Dispatch believes, one paragraph each, read in 90 seconds. Voice over volume. Less, on purpose. No doomscroll."
          />
          <Shot
            src="/screenshots/07-press-kit.jpg"
            caption="/press — the one-liner, the short pitch, key facts, brand notes, and assets on one page."
          />
          <Shot
            src="/screenshots/08-changelog.jpg"
            caption="/changelog — a public record of what shipped."
          />

          <div className="grid md:grid-cols-2 gap-8 mt-10">
            <Shot
              src="/screenshots/09-landing-mobile.jpg"
              caption="Mobile responsive — the front page folds into one column, lead story first."
              compact
            />
            <Shot
              src="/screenshots/10-demo-mobile.jpg"
              caption="Annotated demo on mobile — callouts stack above the part they explain."
              compact
            />
          </div>
        </section>

        <hr className="rule-heavy mb-16" />

        {/* Tech */}
        <section className="mb-20">
          <p className="eyebrow text-center mb-3">Under the hood</p>
          <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-10">
            How it's built.
          </h3>
          <div className="grid md:grid-cols-2 gap-x-12 gap-y-8 max-w-4xl mx-auto">
            <TechBlock title="Frontend">
              Vite + React 18 + Tailwind, code-split per route, set in Libre Caslon
              and Newsreader. Installable as a PWA. Drafts stream in over Server-Sent Events, parsed
              from a fetch body because the request is a POST.
            </TechBlock>
            <TechBlock title="Backend">
              Express on Node. Magic-link auth via signed HTTP-only cookies, so there is no
              sessions table. Rate limits per IP and per email address. Beat pages, share
              links, and reports are rendered on the server so they preview properly.
            </TechBlock>
            <TechBlock title="Database">
              Postgres, any host. Each migration runs in its own transaction. Deleting an
              account cascades everywhere, and a CI script checks that nothing is left.
              Full-text search over past editions with a tsvector index.
            </TechBlock>
            <TechBlock title="AI / LLMs">
              One client, two providers. Public editions are written and judged by
              gemini-3.5-flash-lite on Google's free tier; the server defaults to gpt-4o-mini.
              Embeddings rank stories against the reader's beats so only the closest 30 reach
              the writer. Editions are read aloud by an OpenAI voice, or the browser's own.
              Prompt variants are picked by weight and compared by judge score.
            </TechBlock>
            <TechBlock title="Email">
              Resend, with table-based HTML and a plain-text version of every message.
              One-click unsubscribe headers. If the provider refuses a message, the edition is
              marked failed and retried on the next run instead of being lost.
            </TechBlock>
            <TechBlock title="Cron + delivery">
              An hourly job finds readers whose local send time has come, fetches the sources
              once, then writes and sends each brief. A unique key on reader and date means
              nobody gets two. The public edition is separate: a scheduled GitHub Action
              writes it as static files, so it needs no server.
            </TechBlock>
            <TechBlock title="Observability">
              Sentry and PostHog, both off unless their keys are set. Every model call is
              logged, with its cost where the price is known, and a daily threshold sends an alert. An admin page
              shows spend, variant scores, and recent briefs.
            </TechBlock>
            <TechBlock title="Mobile + extension">
              Expo (React Native) app with magic-link auth, AsyncStorage session,
              brief screen, Expo push notifications. A Chrome new-tab extension that shows
              the latest public edition, or your own backend's.
            </TechBlock>
          </div>
        </section>

        <hr className="rule-heavy mb-16" />

        {/* Interesting decisions */}
        <section className="mb-20 max-w-3xl mx-auto">
          <p className="eyebrow text-center mb-3">Worth talking about</p>
          <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-10">
            Interesting choices the project made.
          </h3>
          <div className="space-y-8">
            <Decision title="The editor's voice is enforced, not requested.">
              The prompt carries 21 good and bad examples of how the editor should sound, and a
              field called "The Editor's Take" that makes the model commit to a position. Then
              plain code checks the draft: no banned phrases, no exclamation marks, no lines
              copied from the examples. A draft that fails goes back once with the list of problems.
            </Decision>
            <Decision title="It has to read the article first.">
              An earlier version wrote from headlines, and called a Git release with breaking
              changes ahead "standard maintenance". Now every article is opened before the writing
              starts, and one that can't be read is left out. A second pass must quote the passage
              behind each story, and code checks that the passage is really there and that no
              number was made up.
            </Decision>
            <Decision title="Quotes have to be real.">
              Editions can feature a comment from the discussion, under the commenter's name.
              The model is not trusted with that. The quote runs only if it matches what that
              person wrote in the thread, and a pull quote lifted from a comment is rejected.
            </Decision>
            <Decision title="An editorial brand, not a SaaS dashboard.">
              A blackletter nameplate, black on newsprint with one red, ruled columns, datelines,
              a drop cap on the lead story, and numbered issues. The product looks like a
              newspaper because it IS a newspaper.
            </Decision>
            <Decision title="Career-grounded, not entertainment-grounded.">
              Every story carries a "why it matters" line tied to the reader's role, with the
              current "Who is hiring" thread on HN as background.
            </Decision>
            <Decision title="Rank first, write second.">
              Before the writer call, the day's stories are ranked against the reader's beats
              with text-embedding-3-small and only the top 30 go into the prompt. On the pool
              for December 21, 2026 that took the prompt from 13,923 tokens to 8,855. If the
              embeddings call fails, the writer gets the whole pool and the brief still ships.
            </Decision>
            <Decision title="Cross-source deduplication, not a feed of feeds.">
              The same story often shows up on HN, Lobsters, and GitHub Trending. URLs are
              reduced to a canonical form, so it becomes one card with links to each
              discussion.
            </Decision>
            <Decision title="LLM-as-judge for drift detection.">
              Every brief gets a second pass from the model that scores it 1–5 on
              coherence, career relevance, and voice. Scores are stored with the prompt variant
              that wrote the brief, so two versions of the prompt can be compared side by side.
              Changing the default stays a human decision.
            </Decision>
          </div>
        </section>

        <hr className="rule-double mb-12" />

        <section className="text-center max-w-2xl mx-auto pb-20">
          <p className="eyebrow mb-3">See it for yourself</p>
          <h3 className="font-display text-3xl md:text-4xl text-ink leading-tight mb-6">
            Read an edition.
          </h3>
          <p className="font-serif-body text-ink-dim leading-relaxed mb-8">
            The public editions are here with no account. Personal editions and email run on the
            backend, which is built and tested but not open to readers yet.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap mb-8">
            <Link to="/today" className="btn-primary">Read the latest edition →</Link>
            <Link to="/demo" className="btn-ghost">See it annotated</Link>
          </div>
          <hr className="rule mb-6" />
          <p className="kicker">
            <Link to="/manifesto" className="text-spot hover:text-ink">Manifesto</Link>
            <span className="mx-3 text-muted">·</span>
            <Link to="/press" className="text-spot hover:text-ink">Press kit</Link>
            <span className="mx-3 text-muted">·</span>
            <Link to="/changelog" className="text-spot hover:text-ink">Changelog</Link>
            <span className="mx-3 text-muted">·</span>
            <Link to="/say-hi" className="text-spot hover:text-ink">Say hi</Link>
          </p>
        </section>
      </main>
    </>
  );
}

function Stat({ n, label, sub }) {
  return (
    <div>
      <p className="font-display text-4xl md:text-5xl leading-none mb-2">{n}</p>
      <p className="eyebrow mb-1">{label}</p>
      <p className="font-serif-body text-muted text-xs italic leading-snug">{sub}</p>
    </div>
  );
}

function Shot({ src, caption, compact }) {
  return (
    <figure className={compact ? "mb-0" : "mb-12"}>
      <div className="showcase-shot">
        <img
          src={src}
          alt={caption}
          loading="lazy"
          width={compact ? 585 : 2160}
          height={compact ? 1266 : 1350}
        />
      </div>
      <figcaption className="font-serif-body italic text-ink-dim text-sm text-center mt-3 max-w-2xl mx-auto leading-relaxed">
        {caption}
      </figcaption>
    </figure>
  );
}

function TechBlock({ title, children }) {
  return (
    <div className="border-l-2 border-spot/40 pl-5">
      <p className="eyebrow mb-2">{title}</p>
      <p className="font-serif-body text-ink-dim leading-relaxed">{children}</p>
    </div>
  );
}

function Decision({ title, children }) {
  return (
    <div>
      <h4 className="font-display text-xl md:text-2xl text-ink leading-snug mb-2">{title}</h4>
      <p className="font-serif-body text-ink-dim leading-relaxed">{children}</p>
    </div>
  );
}
