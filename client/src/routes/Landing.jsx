import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import FrontPage, { layOut } from "../components/FrontPage.jsx";
import { api, IS_STATIC_ONLY } from "../lib/api.js";
import { editionDay, formatDay } from "../lib/dates.js";
import { REPO_URL } from "../lib/site.js";

/* ─── How it works (3 steps) ──────────────────────────────── */
function HowItWorks() {
  const steps = [
    {
      title: "Tell us who's reading",
      body: "Your role, your level, the career domains you want intelligence on. Three steps, under a minute.",
    },
    {
      title: "An editor reads the wires",
      body: "Each weekday a language model reads HN, GitHub Trending, Lobsters, arXiv, and Show HN, opens the articles, then writes only about what affects your field.",
    },
    {
      title: "Career-grounded, five-minute read",
      body: "8 a.m. local, weekdays. Every story carries a 'why it matters' line about skill demand, hiring shifts, or what's worth learning.",
    },
  ];
  return (
    <Spread title="Three steps, then it shows up every morning.">
      {steps.map((step) => (
        <div key={step.title}>
          <h3>{step.title}</h3>
          <p>{step.body}</p>
        </div>
      ))}
    </Spread>
  );
}

/* ─── Anatomy of a brief (three pillars only — less is more) ── */
function Anatomy() {
  const parts = [
    {
      label: "The Lede",
      desc: "One punchy sentence summarizing the day, set as a banner headline. The hook before you commit to reading.",
    },
    {
      label: "The Editor's Pick",
      desc: "One story leads each edition. The single most worth-your-time piece, with a proper paragraph treatment — not a TL;DR.",
    },
    {
      label: "The Pull Quote",
      desc: "A sharp, quotable line, set on its own between two rules.",
    },
  ];
  return (
    <Spread title="Built like a newspaper. Read like one.">
      {parts.map((part) => (
        <div key={part.label}>
          <h3>{part.label}</h3>
          <p>{part.desc}</p>
        </div>
      ))}
    </Spread>
  );
}

/* ─── The front page: the pitch, over the latest real edition ─ */
function Pitch() {
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.sample().then(setBrief).catch((e) => setError(String(e.message || e)));
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-6">
      <section className="banner">
        <h2 className="banner-headline">Reading HackerNews is a part-time job. Outsource it.</h2>
        <p className="banner-deck">
          An attentive AI editor reads the wires (HN, GitHub Trending, Lobsters, arXiv, Show HN) and
          writes a five-minute brief in plain editorial voice, tuned to your role, with an eye on
          who's hiring.
        </p>
      </section>

      {brief ? (
        <FrontPage {...layOut(brief)} rail={<Rail brief={brief} />} />
      ) : (
        <div className="front min-h-[60rem]">
          <div className="front-lead">
            {error ? (
              <p className="font-serif-body text-lg">Couldn't load the latest edition: {error}</p>
            ) : (
              <div className="shimmer h-24" />
            )}
          </div>
          <div className="front-rail">
            <Rail />
          </div>
        </div>
      )}
    </div>
  );
}

function Rail({ brief }) {
  return (
    <>
      <div className="coupon">
        <p className="rail-head">Free, on weekdays</p>
        <p className="font-serif-body leading-snug mb-4">
          {IS_STATIC_ONLY
            ? "No signup needed. Email delivery isn't open to readers yet."
            : "No signup to preview. One-click unsubscribe."}
        </p>
        <div className="flex flex-col gap-2">
          <Link to="/today" className="btn-primary">Read the latest edition</Link>
          <SecondaryCta />
        </div>
      </div>
      <section>
        <h3 className="rail-head">Is your stack due for something?</h3>
        <p className="rail-quote">
          List the tools and versions you run. See which have known security issues or are about to
          lose support, and what to do. <Link to="/stack" className="underline">Check your stack</Link>.
        </p>
      </section>
      {brief && (
        <section>
          <h3 className="rail-head">A real brief, not a mock-up</h3>
          <p className="rail-quote">
            These stories are from the edition for {formatDay(editionDay(brief))}, written for a
            software engineer's beats. Yours would follow the topics you pick.{" "}
            <Link to="/demo" className="underline">See it annotated</Link>.
          </p>
        </section>
      )}
    </>
  );
}

/** A headline over three ruled columns. */
function Spread({ title, children }) {
  return (
    <section className="max-w-6xl mx-auto px-6 mt-12">
      <h2 className="font-display text-3xl md:text-4xl leading-tight border-t-[3px] border-ink pt-3 mb-5">
        {title}
      </h2>
      <div className="news-columns">{children}</div>
    </section>
  );
}

/* ─── FAQ ─────────────────────────────────────────────────── */
function FAQ() {
  const items = [
    {
      q: "Is this actually free?",
      a: "Yes. One email a day, on weekdays, free forever. No upsells, no premium tier hiding behind a paywall. We may add a paid tier later for power features (audio editions, more sources, etc.) but the daily brief stays free.",
    },
    {
      q: "How much email is this?",
      a: "One email per weekday. Five emails a week, at your local 8 a.m. (configurable). You can pause delivery from your account any time, or unsubscribe with one click from any email footer.",
    },
    {
      q: "Where do the stories come from?",
      a: "HackerNews, GitHub Trending, Lobsters, arXiv, and Show HN, fetched fresh for every edition. The month's 'Who is hiring' thread is read as background for the career angle. Every story links to its source.",
    },
    {
      q: "Why an AI editor?",
      a: "Because reading the wires every day is a part-time job. The editor can only pick from stories that were really published, and every link comes from the source, not the model. It reads each article before writing about it, and a second pass drops claims the article doesn't support. A quoted comment is checked against the original thread. It can still get something wrong, so read the source before you rely on a story.",
    },
    {
      q: "What about privacy?",
      a: "We store your email, your preferences, the editions we write for you, and the stories you save or click. No tracking pixels in emails. Delete your account and all of it goes. The privacy page has the details.",
    },
    {
      q: "Can I see past editions?",
      a: "Yes. The public editions are in the archive, and every edition sent to you has its own web page you can revisit, share, or print.",
    },
  ];
  return (
    <Spread title="Questions, answered">
      {items.map((it) => (
        <div key={it.q}>
          <h3>{it.q}</h3>
          <p>{it.a}</p>
        </div>
      ))}
    </Spread>
  );
}

/* ─── Footer ──────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="mt-14">
      <div className="max-w-6xl mx-auto px-6 pb-10">
        <hr className="rule-double mb-8" />
        <div className="grid md:grid-cols-4 gap-8 mb-10">
          <div>
            <p className="font-display text-2xl text-ink mb-2">Dispatch</p>
            <p className="font-serif-body text-muted text-sm italic leading-relaxed">
              A digital newspaper for working developers.
            </p>
          </div>
          <div>
            <p className="kicker mb-3">The paper</p>
            <ul className="space-y-2 font-serif-body text-ink-dim text-sm">
              <li><Link to="/today" className="hover:text-ink">Latest edition</Link></li>
              <li><Link to="/stack" className="hover:text-ink">Check your stack</Link></li>
              <li><Link to="/archive" className="hover:text-ink">Archive</Link></li>
              <li><a href="/feed.xml" className="hover:text-ink">RSS</a></li>
              <li><Link to="/demo" className="hover:text-ink">How to read it</Link></li>
              <li><Link to="/manifesto" className="hover:text-ink">Manifesto</Link></li>
            </ul>
          </div>
          <div>
            <p className="kicker mb-3">Get started</p>
            <ul className="space-y-2 font-serif-body text-ink-dim text-sm">
              <li><Link to="/signup" className="hover:text-ink">Subscribe</Link></li>
              <li><Link to="/login" className="hover:text-ink">Sign in</Link></li>
              <li><Link to="/say-hi" className="hover:text-ink">Say hi to the editor</Link></li>
            </ul>
          </div>
          <div>
            <p className="kicker mb-3">The fine print</p>
            <ul className="space-y-2 font-serif-body text-ink-dim text-sm">
              <li><Link to="/about" className="hover:text-ink">About Dispatch</Link></li>
              <li><Link to="/changelog" className="hover:text-ink">Changelog</Link></li>
              <li><a href={REPO_URL} className="hover:text-ink">Source on GitHub</a></li>
              <li><Link to="/privacy" className="hover:text-ink">Privacy</Link></li>
              <li><Link to="/terms" className="hover:text-ink">Terms</Link></li>
            </ul>
          </div>
        </div>
        <hr className="rule mb-6" />
        <p className="text-center kicker">
          © {new Date().getFullYear()} Dispatch · Edited by an attentive language model
        </p>
      </div>
    </footer>
  );
}

function SecondaryCta() {
  return IS_STATIC_ONLY ? (
    <Link to="/archive" className="btn-ghost">
      Browse the archive
    </Link>
  ) : (
    <Link to="/signup" className="btn-ghost">
      Subscribe
    </Link>
  );
}

/* ─── Main Landing ────────────────────────────────────────── */
export default function Landing() {
  return (
    <>
      {/* Landing uses the default site-wide title/description — PageMeta is still
          mounted so the canonical URL is set to / (rather than left missing). */}
      <PageMeta />
      <Masthead subscript="The morning paper for working developers" />
      <main id="main" tabIndex={-1}>
        <Pitch />
        <HowItWorks />
        <Anatomy />
        <FAQ />
      </main>
      <Footer />
    </>
  );
}
