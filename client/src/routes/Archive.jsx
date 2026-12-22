import { useEffect, useState } from "react";
import EditionList from "../components/EditionList.jsx";
import ErrorState from "../components/ErrorState.jsx";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import WriteTodayButton from "../components/WriteTodayButton.jsx";
import { api, IS_STATIC_ONLY } from "../lib/api.js";
import { listPublicEditions } from "../lib/editions.js";

/** The reader's own editions when signed in, otherwise the public ones. */
async function loadEditions() {
  if (!IS_STATIC_ONLY) {
    try {
      return { own: true, editions: (await api.listEditions()).editions };
    } catch (err) {
      if (err.status !== 401) throw err;
    }
  }
  const editions = await listPublicEditions();
  return { own: false, editions: editions.map((e) => ({ ...e, slug: e.date, edition_date: e.date })) };
}

export default function Archive() {
  const [{ own, editions }, setArchive] = useState({ own: false, editions: null });
  const [error, setError] = useState(null);

  useEffect(() => {
    loadEditions().then(setArchive).catch(setError);
  }, []);

  if (error) return <ErrorState error={error} title="The archive didn't load." />;

  return (
    <>
      <PageMeta title="Archive" description="Back issues of Dispatch, newest first." />
      <Masthead subscript="Back issues" />
      <main id="main" tabIndex={-1} className="max-w-3xl mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <p className="eyebrow mb-3">The archive</p>
          <h2 className="font-display text-4xl md:text-5xl text-ink leading-tight mb-3">
            {own ? "Every edition written for you." : "Every public edition."}
          </h2>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed max-w-xl mx-auto">
            Open one to read, share, or print.
          </p>
        </div>

        <hr className="rule-heavy mb-8" />

        {editions == null && (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="card p-5 space-y-2">
                <div className="shimmer h-3 w-24" />
                <div className="shimmer h-6 w-3/4" />
                <div className="shimmer h-4 w-1/2" />
              </div>
            ))}
          </div>
        )}

        {editions?.length === 0 && (
          <div className="card p-10 text-center">
            <p className="font-serif-body text-ink-dim italic mb-6">
              No editions yet. Your first one arrives at your local send time, or you can have today's now.
            </p>
            <WriteTodayButton />
          </div>
        )}

        {editions?.length > 0 && <EditionList editions={editions} />}
      </main>
    </>
  );
}
