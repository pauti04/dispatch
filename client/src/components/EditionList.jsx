import { Link } from "react-router-dom";
import { formatDay } from "../lib/dates.js";

export default function EditionList({ editions }) {
  return (
    <ul className="space-y-3">
      {editions.map((e) => (
        <li key={e.slug}>
          <Link to={`/edition/${e.slug}`} className="archive-card">
            <div className="flex items-start justify-between gap-4 mb-2">
              <p className="kicker">{formatDay(e.edition_date)}</p>
              <p className="story-meta">
                {e.story_count} {e.story_count === 1 ? "story" : "stories"} · {e.section_count} beats
              </p>
            </div>
            <h3 className="archive-headline">{e.headline || "Untitled edition"}</h3>
            {e.editor_note && <p className="archive-note">{e.editor_note}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
