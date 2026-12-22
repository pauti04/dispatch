import Story from "./Story.jsx";
import FrontPage, { layOut } from "./FrontPage.jsx";
import PullQuote from "./PullQuote.jsx";
import ByTheNumbers from "./ByTheNumbers.jsx";
import SkillsTrending from "./SkillsTrending.jsx";
import ReadingProgress from "./ReadingProgress.jsx";
import { editionDay, formatDay } from "../lib/dates.js";
import { scanned } from "../lib/sources.js";

function FeaturedComment({ fc }) {
  return (
    <figure>
      <h3 className="rail-head">From the comments</h3>
      <blockquote className="rail-quote">“{fc.text}”</blockquote>
      <figcaption className="rail-credit">{fc.author}, on HackerNews</figcaption>
    </figure>
  );
}

export default function BriefView({ brief, prefs, header, footer, bookmarks, editionSlug }) {
  const onBookmark = bookmarks?.toggle;
  const isBookmarked = bookmarks?.isBookmarked || (() => false);
  const storyProps = (st) => ({
    isBookmarked: isBookmarked(st.url),
    onBookmark: onBookmark ? onBookmark : undefined,
    editionSlug,
  });
  const read = scanned(brief.counts);
  const totalStories = brief.sections.reduce((n, s) => n + s.stories.length, 0);
  const readMins = Math.max(1, Math.round(totalStories * (prefs?.depth === "deep" ? 1.2 : 0.6)));

  const page = layOut(brief);
  const below = page.rest.slice(4);

  return (
    <>
    <ReadingProgress />
    <main id="main" tabIndex={-1} className="max-w-6xl mx-auto px-6 pt-4 pb-10">
      {header && <div className="no-print pb-3 border-b border-rule">{header}</div>}

      {brief.founder_note?.body && (
        <section className="founder-note mt-5 max-w-2xl mx-auto" aria-label="Note from the editor">
          <p className="kicker mb-1">From the editor's desk</p>
          <p className="font-serif-body text-lg leading-snug">{brief.founder_note.body}</p>
        </section>
      )}

      <section className="banner">
        <h2 className="banner-headline">{brief.headline}</h2>
        {brief.editor_note && <p className="banner-deck">{brief.editor_note}</p>}
        <p className="byline">
          {totalStories} {totalStories === 1 ? "story" : "stories"} on {brief.sections.length}{" "}
          {brief.sections.length === 1 ? "beat" : "beats"}, about {readMins} {readMins === 1 ? "minute" : "minutes"}
        </p>
      </section>

      {!page.lead ? (
        <p className="front font-serif-body text-lg text-center py-16">
          Nothing on your beats today. Try broader topics, or come back in an hour.
        </p>
      ) : (
        <>
          <FrontPage
            {...page}
            storyProps={storyProps}
            rail={
              <>
                {brief.take && (
                  <section>
                    <h3 className="rail-head">The Editor's Take</h3>
                    <p className="rail-take">{brief.take}</p>
                  </section>
                )}
                {brief.featured_comment && <FeaturedComment fc={brief.featured_comment} />}
                <ByTheNumbers brief={brief} />
              </>
            }
          >
            <PullQuote text={brief.pull_quote} />
          </FrontPage>

          {below.length > 0 && (
            <div className="fold">
              {below.map((st) => (
                <Story key={st.ref} story={st} topic={st.topic} {...storyProps(st)} />
              ))}
            </div>
          )}

          {bookmarks?.authed && (
            <div className="mt-8 max-w-md">
              <SkillsTrending />
            </div>
          )}
        </>
      )}

      {Array.isArray(brief.letters) && brief.letters.length > 0 && (
        <section className="letters-section">
          <h3 className="rail-head">Letters from yesterday's readers</h3>
          {brief.letters.map((l) => (
            <figure key={l.id} className="letter-card">
              <blockquote className="letter-body">{l.body}</blockquote>
              <figcaption className="letter-attr">— {l.author || "a reader"}</figcaption>
            </figure>
          ))}
        </section>
      )}

      {footer && <div>{footer}</div>}

      <footer className="mt-12 pt-3 border-t border-ink text-center">
        <p className="font-serif-body text-muted max-w-xl mx-auto">
          Edited by a language model{brief.model && ` (${brief.model})`} from {read.stories} stories across {read.sources}{" "}
          sources. Issued {formatDay(editionDay(brief))}.
        </p>
      </footer>
    </main>
    </>
  );
}
