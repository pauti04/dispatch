import { api } from "../lib/api.js";
import { sourceLabel } from "../lib/sources.js";

const TONES = {
  hyped: "Much discussed",
  skeptical: "Skeptical",
  experimental: "Experimental",
  deep_dive: "Deep dive",
};

/**
 * One story, set the way a paper sets it: a label, a headline, then a paragraph that opens with
 * where it came from. A `lead` story gets a larger headline, a deck, and two columns of text.
 */
export default function Story({ story, topic, lead = false, isPick = false, isBookmarked, onBookmark, editionSlug }) {
  const label = isPick ? "The Editor's Pick" : topic;
  const tone = TONES[story.hype];
  const isLead = lead || isPick;
  const deepDive = isLead && story.deep_dive;
  const showBookmark = typeof onBookmark === "function";

  const onLinkClick = () => {
    // Fire click beacon (silent, keepalive — won't delay navigation). Only when authed; the
    // backend gates on auth and silently ignores otherwise. The bookmark-toggle UI also requires
    // auth, so `onBookmark` being a function is a proxy for "authed".
    if (showBookmark) {
      api.trackClick({
        edition_slug: editionSlug,
        story_url: story.url,
        story_source: story.source,
        story_title: story.title,
      });
    }
  };

  const dateline = <span className="dateline">{sourceLabel(story.source)} — </span>;

  return (
    <article className={`story ${isLead ? "story-lead" : ""}`}>
      {(label || tone) && (
        <p className="story-label">
          {label}
          {tone && <span className="story-tone">{label && " · "}{tone}</span>}
        </p>
      )}

      <a href={story.url} target="_blank" rel="noreferrer" className="editorial block" onClick={onLinkClick}>
        <h3 className="story-title">{story.title}</h3>
        {deepDive && story.tldr && <p className="story-deck">{story.tldr}</p>}
        <div className="story-body">
          {deepDive ? (
            <p className="dropcap">{story.deep_dive}</p>
          ) : (
            story.tldr && <p>{dateline}{story.tldr}</p>
          )}
          {story.why_it_matters && (
            <p><span className="run-in">Why it matters.</span> {story.why_it_matters}</p>
          )}
          {story.action && (
            <p><span className="run-in">What to do.</span> {story.action}</p>
          )}
          {story.community_take && (
            <p><span className="run-in">In the thread.</span> {story.community_take}</p>
          )}
        </div>
      </a>

      <div className="story-foot">
        <span className="story-meta">
          {deepDive && `${sourceLabel(story.source)}, `}
          {renderMeta(story)}
        </span>
        {showBookmark && story.predicted_click && (
          <span className="predicted-dot" title="Looks like one of your reads">●</span>
        )}
        {story.alt_sources?.map((alt) => (
          <a key={alt.url} href={alt.url} target="_blank" rel="noreferrer" className="alt-source-link">
            Also on {alt.label}
            {typeof alt.comments === "number" ? ` (${alt.comments})` : ""}
          </a>
        ))}
        {showBookmark && (
          <button
            onClick={() => onBookmark(story)}
            className={`bookmark-btn no-print ${isBookmarked ? "saved" : ""}`}
            aria-label={isBookmarked ? "Remove bookmark" : "Save story"}
            title={isBookmarked ? "Remove bookmark" : "Save story"}
          >
            {isBookmarked ? "★" : "☆"}
          </button>
        )}
      </div>
    </article>
  );
}

function renderMeta(story) {
  const m = story.meta || {};
  switch (story.source) {
    case "hackernews":
    case "show_hn":
    case "lobsters":
      return `${m.score ?? 0} points, ${m.comments ?? 0} comments`;
    case "github_trending":
      return `${m.language || "Repository"}, ${m.stars_today ?? 0} stars today`;
    case "arxiv":
      return (m.categories || []).slice(0, 3).join(", ");
    default:
      return null;
  }
}
