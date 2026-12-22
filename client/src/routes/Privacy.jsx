import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { ISSUES_URL } from "../lib/site.js";

const ANALYTICS_ON = Boolean(import.meta.env.VITE_POSTHOG_KEY);
const ERROR_REPORTS_ON = Boolean(import.meta.env.VITE_SENTRY_DSN);

export default function Privacy() {
  return (
    <>
      <PageMeta
        title="Privacy policy"
        description="What data Dispatch collects, what we do with it, and what we never do. Short, in plain English."
      />
      <Masthead subscript="Privacy policy" />
      <main id="main" tabIndex={-1} className="legal-page">
        <p className="eyebrow text-center mb-3">The fine print</p>
        <h2 className="font-display text-4xl md:text-5xl text-ink text-center leading-tight mb-3">
          Privacy policy.
        </h2>
        <p className="kicker text-center mb-12">
          Plain English. Last updated December 21, 2026.
        </p>

        <hr className="rule-heavy mb-10" />

        <article className="legal-body">
          <h3>If you're only reading</h3>
          <p>
            The public editions need no account. They are files, loaded from this site's host
            (Vercel) and from GitHub, and both see your IP address the way any web server does.
            Choices you make here, such as your role and beats, stay in your browser.
          </p>

          <p>
            The <Link to="/stack" className="text-spot">stack check</Link> runs in your browser. It
            looks up each tool name and version on endoflife.date, OSV.dev, npm, PyPI, and Packagist,
            and they see your IP address too. The list is not sent to Dispatch or saved. A link you copy
            contains the list, so whoever has the link can read it.
          </p>

          <h3>If you have an account, what we store</h3>
          <p>
            Your email address (so we can send you the brief), the role and skill level you picked
            (so we can tune the brief), the beats you selected (so we can pick the right stories),
            and the timezone + delivery time you chose (so we can send on schedule). That's it on the
            account side.
          </p>
          <p>
            On the activity side: each edition we generate for you (so you can browse your archive),
            the stories you save (so you can find them later), and the stories you click (so the
            brief can learn what you actually read). Letters you send to the editor are kept too. If a link with campaign tags brought you here, those tags are saved when you sign up.
          </p>

          <h3>What we don't store</h3>
          <p>
            We don't put tracking pixels in emails. We don't sell anything to advertisers because
            we don't have any.{" "}
            {ANALYTICS_ON
              ? "This site uses PostHog to count page views and a few actions such as opening the demo. Session recording is off."
              : "This site runs no analytics."}{" "}
            {ERROR_REPORTS_ON && "When a page crashes, a report goes to Sentry."}
          </p>

          <h3>Who sees your data</h3>
          <p>
            Only us, and the vendors that deliver the product:{" "}
            <strong className="text-ink">Vercel</strong> and{" "}
            <strong className="text-ink">Render</strong> host it;{" "}
            <strong className="text-ink">Neon</strong> stores the database;{" "}
            <strong className="text-ink">Resend</strong> sends the email;{" "}
            <strong className="text-ink">OpenAI</strong> writes the brief.
          </p>
          <p>
            OpenAI receives the headlines we pull from public sources (HackerNews, GitHub Trending,
            arXiv, etc.), your role, level, and beats, a summary of the kinds of stories you click,
            and the text of any letter picked for the next day's brief. It does not receive your
            email address or your name.
          </p>

          <h3>Cookies</h3>
          <p>
            One: a signed HTTP-only session cookie set when you sign in via magic link. It says
            "this browser belongs to user X." Nothing else, and no advertising cookies.
            {ANALYTICS_ON && " PostHog keeps an anonymous ID in a cookie and in your browser's storage."}
          </p>

          <h3>How to delete your data</h3>
          <p>
            From your account page, click <em>Delete account</em>. Everything — your user record,
            preferences, subscription, editions, bookmarks, click history — cascade-deletes within
            seconds. The database host's own short-term backups expire on its schedule.
          </p>

          <h3>Children</h3>
          <p>
            Dispatch is built for working developers and students. We don't knowingly collect data
            from anyone under 13. If a parent or guardian thinks we have, tell us and we'll delete
            it.
          </p>

          <h3>Changes</h3>
          <p>
            If we change anything that matters, we'll update this page and email subscribers at
            least 14 days before it takes effect. No 60-page legal updates buried in your inbox.
          </p>

          <h3>How to reach us</h3>
          <p>
            Open an <a href={ISSUES_URL} className="text-spot">issue on GitHub</a>. Issues are
            public, so don't put personal details in one.
          </p>
        </article>

        <hr className="rule-double mt-16 mb-6" />
        <p className="text-center kicker">
          <Link to="/" className="hover:text-ink">← Back to Dispatch</Link>
        </p>
      </main>
    </>
  );
}
