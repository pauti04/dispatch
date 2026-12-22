import { Link } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { ISSUES_URL, REPO_URL } from "../lib/site.js";

export default function SayHi() {
  return (
    <>
      <PageMeta
        title="Say hi"
        description="How to reach the developer behind Dispatch: what's worth writing about, and where to send it."
      />
      <Masthead subscript="Say hi to the editor" />
      <main id="main" tabIndex={-1} className="legal-page">
        <p className="eyebrow text-center mb-3">From the editor's desk</p>
        <h2 className="font-display text-4xl md:text-5xl text-ink text-center leading-tight mb-12">
          Tell me what's off.
        </h2>

        <hr className="rule-heavy mb-10" />

        <article className="legal-body">
          <p>
            Dispatch is built by one developer, in the open. There's no support queue. Questions,
            complaints, and ideas all go to the same place: the project's issue tracker on GitHub.
          </p>
          <p>
            <strong>What's worth writing about:</strong> a brief that felt off — a story
            that didn't belong, a line that sounded like marketing, a beat you wanted but
            didn't get. A feature that broke. A feature that you wish existed. Anything you'd say
            at a meetup.
          </p>
          <p>
            Issues are public, so leave out anything private.
          </p>
        </article>

        <div className="flex items-center justify-center gap-3 flex-wrap mt-12">
          <a href={`${ISSUES_URL}/new`} target="_blank" rel="noreferrer" className="btn-primary">
            Open an issue
          </a>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn-ghost">
            Read the source
          </a>
        </div>

        <hr className="rule-double mt-16 mb-6" />
        <p className="text-center kicker">
          <Link to="/manifesto" className="text-spot hover:text-ink">Read the manifesto</Link>
          <span className="mx-3 text-muted">·</span>
          <Link to="/today" className="text-spot hover:text-ink">Read the latest edition</Link>
        </p>
      </main>
    </>
  );
}
