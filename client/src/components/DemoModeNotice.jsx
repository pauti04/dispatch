import { Link } from "react-router-dom";
import Masthead from "./Masthead.jsx";
import PageMeta from "./PageMeta.jsx";

/** Shown in place of a page that needs an account when the site runs without a backend. */
export default function DemoModeNotice({ feature, subscript = "The public site" }) {
  const name = feature || "This page";
  return (
    <>
      <PageMeta
        title={`${name} · demo mode`}
        description={`${name} needs the live service. The public site carries the editions, the archive, and the story behind Dispatch.`}
      />
      <Masthead subscript={subscript} />
      <main id="main" tabIndex={-1} className="max-w-xl mx-auto px-6 py-20 text-center">
        <p className="eyebrow mb-4">Demo mode</p>
        <h2 className="font-display text-3xl md:text-4xl text-ink leading-tight mb-5">
          {name} needs the live service.
        </h2>
        <p className="font-serif-body text-ink-dim leading-relaxed mb-10">
          This is the public site: the published editions, the archive, and the story behind
          Dispatch. Accounts and email delivery run on a backend that isn't open to readers yet.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap mb-10">
          <Link to="/today" className="btn-primary">
            Read the latest edition
          </Link>
          <Link to="/showcase" className="btn-ghost">
            About this project
          </Link>
        </div>
        <hr className="rule-double mt-12 mb-4" />
        <p className="kicker">
          <Link to="/archive" className="text-spot hover:text-ink">
            Archive
          </Link>
          <span className="mx-3 text-muted">·</span>
          <Link to="/manifesto" className="text-spot hover:text-ink">
            Manifesto
          </Link>
          <span className="mx-3 text-muted">·</span>
          <Link to="/say-hi" className="text-spot hover:text-ink">
            Say hi
          </Link>
        </p>
      </main>
    </>
  );
}
