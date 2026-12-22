import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { ISSUES_URL } from "../lib/site.js";

export default function About() {
  return (
    <>
      <PageMeta
        title="About"
        description="Why Dispatch was built — the morning newspaper recast for working developers. What we believe, who builds this, and what's explicitly out of scope."
      />
      <Masthead subscript="About Dispatch" />
      <main id="main" tabIndex={-1} className="legal-page">
        <p className="eyebrow text-center mb-3">A short history</p>
        <h2 className="font-display text-4xl md:text-5xl text-ink text-center leading-tight mb-3">
          Why Dispatch exists.
        </h2>
        <p className="kicker text-center mb-12">
          The product, in five paragraphs.
        </p>

        <hr className="rule-heavy mb-10" />

        <article className="legal-body">
          <p className="dropcap">
            Technology moves too fast for any working developer to keep up by reading. There are
            too many sources, too much noise, too many takes about the same launch, and most of
            what's worth reading is buried under what isn't. The standard answer — bookmark
            HackerNews, follow a few people, skim the feeds — works for some people some days, but
            mostly produces the feeling of being slightly behind on something you can't name.
          </p>
          <p>
            Dispatch is built on a different premise: <em>an editor curates a morning paper for
            you</em>. An attentive AI editor, in this case, but an editor nonetheless. For each
            edition it reads HackerNews top stories, GitHub Trending, Lobsters, arXiv's
            newest AI papers, Show HN's recent launches, and the month's "Who is hiring" thread.
            From that pool — usually a hundred or so distinct items — it selects what matches your
            role, skill level, and chosen beats. Then it writes the brief in a careful editorial
            voice, including a <em>why this matters</em> line on every story that's grounded in
            your career arc, not generic news framing.
          </p>
          <p>
            The result is a five-minute morning read shaped like a newspaper: a lede, an editor's
            note, an Editor's Pick with a deeper paragraph treatment, a featured comment from the
            HackerNews discussion when there is one, a pull quote, and the day's stories grouped by
            the beats you chose. Free, on weekdays.
          </p>
          <p>
            Behind the page lives the actual work: pre-filtering so that only the 30 most
            relevant stories reach the writer, clustering so the same story doesn't appear three
            times, a check of every draft against the house rules, a second model that scores
            each brief to catch drift, and click signals that nudge a reader's own edition over
            time. None of it is visible on the page. All of it is in the repo.
          </p>
          <p>
            The thing we care about most is the <em>voice</em>. Dispatch isn't trying to sound
            breathless. It isn't trying to sound like LinkedIn. It's trying to sound like a
            thoughtful friend with a newsroom job who read the wires this morning and is now
            telling you what mattered. If it ever starts sounding like anything else, that's a bug.
            Say so and it gets tuned.
          </p>
        </article>

        <hr className="rule-heavy mt-16 mb-10" />

        <p className="eyebrow text-center mb-3">Who builds this</p>
        <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-3">
          One developer, one editor.
        </h3>
        <p className="kicker text-center mb-10">From the person who builds it.</p>

        <article className="legal-body">
          <p>
            I'm a developer who started building Dispatch because I was tired of opening
            HackerNews every morning and feeling like I'd missed something — and equally tired
            of opening it and finding nothing worth the twenty minutes. The signal was there.
            The interface for getting at it wasn't. I had been reading a stack of email
            newsletters that were either too breathless, too generic, or so long they joined
            the pile of things I'd "read later." I wanted a morning paper that respected my
            time, knew what I was working on, and read like someone had actually thought about
            the news instead of just listing it.
          </p>
          <p>
            So I built one. Then I rebuilt it. Then I tightened the prompt. Then I added the
            sources I trust, dropped the ones I didn't, taught the editor to write a
            <em> why-this-matters</em> line for every story, grounded in your role and the hiring
            signal underneath it. Then I rebuilt the page until it stopped looking like a
            dashboard and started looking like a newspaper, which is what it is. Editions go out
            without a human reading them first, so the rules are enforced in code: a draft that
            breaks the voice or comes up short goes back once with notes, and a quote the commenter
            never wrote is cut.
          </p>
          <p>
            If anything feels off — a story that didn't belong, a line that sounded like a press
            release, a beat that's not landing —{" "}
            <a href={ISSUES_URL} className="text-spot hover:text-ink">tell me on GitHub</a>.
            Lines that sound wrong become examples of how not to write.
          </p>
        </article>

        <hr className="rule-heavy mt-16 mb-10" />

        <p className="eyebrow text-center mb-3">What Dispatch is not</p>
        <h3 className="font-display text-3xl md:text-4xl text-ink text-center leading-tight mb-10">
          A short list of things we're deliberately not building.
        </h3>

        <article className="legal-body">
          <p>
            <strong className="text-ink">Dispatch is not a social network.</strong> There's no
            feed, no following, no profile. The unit of Dispatch is the daily brief, not the
            user-generated post.
          </p>
          <p>
            <strong className="text-ink">Dispatch is not a feed reader.</strong> If you want
            every story from a source, RSS exists and we won't outcompete it. We're trying to
            be the opposite — a handful picked, the rest of the hundred ignored.
          </p>
          <p>
            <strong className="text-ink">Dispatch is not the world's best AI news app.</strong>
            {" "}We have no ambitions to be your one-stop everything. We're trying to be the one
            tab you keep open with your coffee.
          </p>
          <p>
            <strong className="text-ink">Dispatch is not a content marketing channel.</strong>
            {" "}We don't write blog posts to rank for keywords. We don't write threads to chase
            engagement. The product earns its own attention or it doesn't deserve any.
          </p>
          <p>
            <strong className="text-ink">Dispatch is not for sale.</strong> Free forever for
            the daily brief. If we ever charge, it's for power features (audio at scale, more
            sources, team versions) — never for the brief itself.
          </p>
        </article>

        <hr className="rule-double mt-16 mb-6" />
        <p className="text-center kicker">
          <Link to="/today" className="text-spot hover:text-ink">Read the latest edition →</Link>
          <span className="mx-3 text-muted">·</span>
          <Link to="/say-hi" className="text-spot hover:text-ink">Say hi to the editor</Link>
        </p>
      </main>
    </>
  );
}
