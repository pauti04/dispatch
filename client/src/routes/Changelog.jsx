import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";

const ENTRIES = [
  {
    when: "December 2026",
    items: [
      "A new look: newsprint, a blackletter nameplate, and a front page set in ruled columns.",
      "The public edition is now a dated series with an archive, one version per role, and a page per day. It used to be a single sample from May shown as today's.",
      "The stack check: list the tools and versions you run, and see which need an upgrade, by when, why, and which goes first.",
      "The editor opens every article before writing about it. A second pass compares each claim with the article and drops what isn't there.",
      "Stories can say what to do. There is no minimum number of stories, so a quiet day gets a short edition.",
      "Every draft is checked in code against the voice rules, and sent back once if it fails.",
      "A featured comment only runs if that person really wrote it.",
      "Reddit and Layoffs.fyi removed as sources: both had stopped working. The hiring signal now reads the current month's thread.",
      "The server runs on any Postgres, and its migrations, signup, morning run, and account deletion are tested against a real one.",
      "Signed-in readers can have today's edition written on the spot instead of waiting for the morning.",
      "Any edition can be read aloud by the browser.",
      "A line that copies one of the prompt's style examples is sent back, and dropped if it comes back again.",
      "Failed emails are retried instead of being recorded as sent.",
      "Discover no longer shows made-up example stories.",
      "Claims on this site that nobody had measured were measured or removed.",
    ],
  },
  {
    when: "May 25 – 29, 2026",
    items: [
      "Server tests and continuous integration.",
      "Pages that need an account explain themselves on the public site instead of showing an error.",
      "A title and description for every page.",
      "Accessibility fixes: landmarks, skip link, button semantics.",
      "Pages load on demand, which cut the first download by about 40%.",
    ],
  },
  {
    when: "May 19, 2026",
    items: [
      "First public version: landing, onboarding, streaming briefs, accounts by magic link, archive, search, saved stories, audio editions, mobile app, and browser extension.",
      "The annotated edition at /demo.",
      "The manifesto and press pages.",
    ],
  },
];

export default function Changelog() {
  return (
    <>
      <PageMeta
        title="Changelog"
        description="What has changed on Dispatch, written by hand when something lands worth mentioning."
      />
      <Masthead subscript="What changed" />
      <main id="main" tabIndex={-1} className="legal-page">
        <p className="eyebrow text-center mb-3">Changelog</p>
        <h2 className="font-display text-4xl md:text-5xl text-ink text-center leading-tight mb-3">
          What shipped, and when.
        </h2>
        <p className="font-serif-body italic text-ink-dim text-center mb-12">
          A running log of what got built, what got cut, and what got tightened.
        </p>

        <hr className="rule-heavy mb-12" />

        <div className="space-y-12">
          {ENTRIES.map((entry, i) => (
            <section key={i}>
              <p className="kicker mb-3">{entry.when}</p>
              <hr className="rule mb-5" />
              <ul className="font-serif-body text-ink-dim text-lg leading-relaxed list-disc pl-5 space-y-2">
                {entry.items.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <hr className="rule-double mt-16 mb-6" />
        <p className="text-center kicker">
          <Link to="/manifesto" className="text-spot hover:text-ink">Read the manifesto</Link>
          <span className="mx-3 text-muted">·</span>
          <Link to="/say-hi" className="text-spot hover:text-ink">Suggest a change</Link>
        </p>
      </main>
    </>
  );
}
