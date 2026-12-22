import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { ISSUES_URL } from "../lib/site.js";

export default function Press() {
  return (
    <>
      <PageMeta
        title="Press kit"
        description="Everything you need to write about Dispatch — the one-liner, the short pitch, key facts, a sample edition, and assets."
      />
      <Masthead subscript="Press kit · everything in one place" />
      <main id="main" tabIndex={-1} className="legal-page">
        <p className="eyebrow text-center mb-3">Press kit</p>
        <h2 className="font-display text-4xl md:text-5xl text-ink text-center leading-tight mb-3">
          Writing about Dispatch?
        </h2>
        <p className="font-serif-body italic text-ink-dim text-center mb-12">
          Everything you need is here. If anything's missing, ask.
        </p>

        <hr className="rule-heavy mb-10" />

        <section className="mb-12">
          <p className="kicker mb-3">The one-liner</p>
          <p className="font-display text-2xl md:text-3xl text-ink leading-snug border-l-2 border-spot pl-5">
            The morning paper for working developers — written by an editor that actually read
            this week's wires.
          </p>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">The short version</p>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed">
            Dispatch is a five-minute weekday brief for working developers. An AI editor reads
            HackerNews, GitHub Trending, Lobsters, arXiv, Show HN, and the month's hiring thread,
            then writes a tight brief in an editorial voice, tuned to the reader's role. Free.
            Built on the premise that an editor curates better than a feed — even when the
            editor is a language model.
          </p>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">The 30-second pitch</p>
          <ul className="font-serif-body text-ink-dim text-lg leading-relaxed list-disc pl-5 space-y-2">
            <li>Reading HackerNews every morning is a part-time job. Dispatch outsources it.</li>
            <li>One brief per weekday, tuned to your role and beats. Five minutes.</li>
            <li>Five sources in, a handful of stories out, one voice.</li>
            <li>Stories say why they matter to the reader's role, when the source supports it.</li>
            <li>Free. No ads. No upsell.</li>
          </ul>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">Key facts</p>
          <dl className="grid md:grid-cols-2 gap-x-10 gap-y-4 font-serif-body text-ink-dim">
            <div>
              <dt className="eyebrow mb-1">Format</dt>
              <dd>A public edition on the web, with an archive. A personal edition by email, not open yet.</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Sources</dt>
              <dd>HackerNews · GitHub Trending · Lobsters · arXiv · Show HN, with "Who is hiring" as background.</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Model</dt>
              <dd>Public editions are written by gemini-3.5-flash-lite. Stories are ranked with embeddings first, so the writer reads a shorter list.</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Tooling</dt>
              <dd>Vite + React + Tailwind frontend. Express + Postgres + Resend backend. MIT licensed.</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Price</dt>
              <dd>Free. The daily brief stays free.</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Status</dt>
              <dd>Pre-launch, with no subscribers yet. Built by one developer.</dd>
            </div>
          </dl>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">Who makes it</p>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed">
            One developer, who wanted a morning paper about software and couldn't find one short
            enough to finish.
          </p>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">Sample edition</p>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed mb-3">
            The latest public edition is at
            {" "}<Link to="/today" className="text-spot hover:text-ink">/today</Link>
            {" "}with no signup, and past ones are in the
            {" "}<Link to="/archive" className="text-spot hover:text-ink">archive</Link>. An annotated walkthrough lives at
            {" "}<Link to="/demo" className="text-spot hover:text-ink">/demo</Link>.
          </p>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">Assets</p>
          <ul className="font-serif-body text-ink-dim text-lg leading-relaxed list-disc pl-5 space-y-2">
            <li><a href="/icon.svg" className="text-spot hover:text-ink">Mark (SVG)</a> — the "D" wordmark on ink</li>
            <li><a href="/icon-maskable.svg" className="text-spot hover:text-ink">Mark (maskable SVG)</a> — for app icons</li>
            <li><a href="/og.png" className="text-spot hover:text-ink">Open Graph card</a> — for embeds</li>
            <li>Screenshots: open any edition page and screenshot. The paper IS the screenshot.</li>
          </ul>
        </section>

        <section className="mb-12">
          <p className="kicker mb-3">Brand</p>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed">
            The look is intentional: a paper newspaper, redrawn for the screen.
            Ink (#1b1a17) on newsprint (#eeeae0) with one red (#8f1d14). The nameplate is Manufacturing
            Consent, headlines are Libre Caslon Condensed, text is Newsreader, labels are Libre Franklin. Tagline: <em>"The wire, edited."</em> The masthead
            is hand-set; the rules are double-ruled; the colophon is a colophon, not a footer.
          </p>
        </section>

        <hr className="rule-double mt-16 mb-6" />
        <p className="text-center kicker">
          <a href={ISSUES_URL} className="text-spot hover:text-ink">Ask a question on GitHub →</a>
          <span className="mx-3 text-muted">·</span>
          <Link to="/manifesto" className="text-spot hover:text-ink">Read the manifesto</Link>
        </p>
      </main>
    </>
  );
}
