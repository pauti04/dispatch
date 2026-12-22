import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import BriefView from "../components/BriefView.jsx";
import ErrorState from "../components/ErrorState.jsx";
import RoleSwitcher from "../components/RoleSwitcher.jsx";
import Shimmer from "../components/Shimmer.jsx";
import { api, IS_STATIC_ONLY } from "../lib/api.js";
import { editionDay, formatDay, localToday } from "../lib/dates.js";

export default function Today() {
  const [params] = useSearchParams();
  const role = params.get("role") || undefined;
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.sample({ role }).then(setBrief).catch(setError);
  }, [role]);

  if (error) return <ErrorState error={error} title="The latest edition didn't load." />;
  if (!brief) return <Shimmer subscript="Fetching the latest edition…" />;

  const day = editionDay(brief);
  const isToday = day === localToday();

  return (
    <>
      <PageMeta
        title={isToday ? "Today's edition" : "The latest edition"}
        description={`The Dispatch public edition for ${formatDay(day)}: ${brief.headline}`}
      />
      <Masthead date={day} subscript={isToday ? "Today's public edition" : "The latest public edition"} />

      <nav aria-label="Subscribe" className="cta-strip no-print">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <p className="font-serif-body italic text-ink-dim text-sm">
            {IS_STATIC_ONLY
              ? "The public edition. Past ones are in the archive."
              : "The public edition. Your own is tuned to your role, skill level, and beats."}
          </p>
          <div className="flex gap-2">
            {IS_STATIC_ONLY ? (
              <Link to="/archive" className="btn-primary">
                Browse the archive
              </Link>
            ) : (
              <>
                <Link to="/try" className="btn-ghost">
                  Build my edition
                </Link>
                <Link to="/signup" className="btn-primary">
                  Subscribe
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <BriefView
        brief={brief}
        prefs={{ depth: brief.depth || "standard" }}
        header={
          brief.roles?.length > 1 && (
            <RoleSwitcher roles={brief.roles} current={brief.role} path="/today" />
          )
        }
      />
    </>
  );
}
