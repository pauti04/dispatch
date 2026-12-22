import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import PageMeta from "../components/PageMeta.jsx";
import BriefView from "../components/BriefView.jsx";
import ErrorState from "../components/ErrorState.jsx";
import ReadAloud from "../components/ReadAloud.jsx";
import RoleSwitcher from "../components/RoleSwitcher.jsx";
import Shimmer from "../components/Shimmer.jsx";
import DemoModeNotice from "../components/DemoModeNotice.jsx";
import { api, API_BASE, IS_STATIC_ONLY } from "../lib/api.js";
import { formatDay } from "../lib/dates.js";
import { loadPublicEdition } from "../lib/editions.js";
import { useBookmarks } from "../hooks/useBookmarks.js";

function LetterForm({ slug }) {
  const [body, setBody] = useState("");
  const [status, setStatus] = useState(null); // 'sending' | 'sent' | error string

  const submit = async (e) => {
    e.preventDefault();
    if (body.trim().length < 20) {
      setStatus("Letters must be at least 20 characters.");
      return;
    }
    setStatus("sending");
    try {
      await api.postLetter(slug, body.trim());
      setStatus("sent");
      setBody("");
      setTimeout(() => setStatus(null), 4000);
    } catch (err) {
      setStatus(String(err.message || err));
    }
  };

  return (
    <section className="letter-form no-print">
      <p className="eyebrow text-center mb-2">Letters to the Editor</p>
      <p className="font-serif-body text-ink-dim text-sm italic text-center mb-5 max-w-lg mx-auto">
        Have a take on this edition? Send a short letter. The best go into tomorrow's brief.
      </p>
      <form onSubmit={submit} className="max-w-2xl mx-auto">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={4}
          maxLength={800}
          placeholder="Two sentences works. Three is plenty."
          className="letter-textarea"
        />
        <div className="flex items-center justify-between gap-3 mt-3">
          <p className="kicker">
            {body.length}/800 {body.length < 20 && "(min 20)"}
          </p>
          <div className="flex items-center gap-3">
            {status === "sent" && <span className="kicker">✓ Letter sent</span>}
            {status && status !== "sending" && status !== "sent" && (
              <span className="kicker text-spot">{status}</span>
            )}
            <button
              className="btn-primary"
              disabled={status === "sending" || body.trim().length < 20}
            >
              {status === "sending" ? "Sending…" : "Send letter"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}

/** Native share sheet where there is one, clipboard otherwise. Returns what to tell the reader. */
async function shareLink(url, title) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return "";
    } catch (err) {
      if (err.name === "AbortError") return "";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "Link copied";
  } catch {
    return "Couldn't copy the link";
  }
}

function useFlash() {
  const [flash, setFlash] = useState("");
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(""), 4000);
    return () => clearTimeout(t);
  }, [flash]);
  return [flash, setFlash];
}

/** Public editions live at /edition/YYYY-MM-DD; readers' own editions at /edition/<random slug>. */
export default function Edition() {
  const { slug } = useParams();
  if (/^\d{4}-\d{2}-\d{2}$/.test(slug)) return <PublicEdition key={slug} date={slug} />;
  if (IS_STATIC_ONLY) {
    return <DemoModeNotice feature="A personal edition" subscript="Edition · demo mode" />;
  }
  return <PersonalEdition key={slug} slug={slug} />;
}

function PublicEdition({ date }) {
  const [params] = useSearchParams();
  const role = params.get("role") || undefined;
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState(null);
  const [flash, setFlash] = useFlash();

  useEffect(() => {
    loadPublicEdition({ date, role }).then(setBrief).catch(setError);
  }, [date, role]);

  if (error) {
    return (
      <ErrorState
        error={error}
        title="No edition for that day."
        subtitle="Dispatch publishes on weekdays. The archive lists every edition there is."
      />
    );
  }
  if (!brief) return <Shimmer subscript="Loading edition…" />;

  const url = window.location.href;
  const post = encodeURIComponent(`${brief.headline}\n\n${url}`);

  return (
    <>
      <PageMeta title={brief.headline} description={brief.editor_note} />
      <Masthead date={date} subscript={`Public edition for ${formatDay(date)}`} />
      <nav aria-label="Edition actions" className="cta-strip no-print">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <Link to="/archive" className="kicker">
            ← All editions
          </Link>
          <div className="flex gap-2 flex-wrap items-center">
            {flash && <span className="kicker" role="status">{flash}</span>}
            <ReadAloud brief={brief} />
            <button
              className="btn-primary"
              onClick={async () => setFlash(await shareLink(url, brief.headline))}
            >
              Share
            </button>
            <a
              className="btn-ghost"
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(brief.headline)}&url=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noreferrer"
            >
              Post to X
            </a>
            <a
              className="btn-ghost"
              href={`https://bsky.app/intent/compose?text=${post}`}
              target="_blank"
              rel="noreferrer"
            >
              Post to Bluesky
            </a>
          </div>
        </div>
      </nav>
      <BriefView
        brief={brief}
        prefs={{ depth: brief.depth }}
        header={
          brief.roles.length > 1 && (
            <RoleSwitcher roles={brief.roles} current={brief.role} path={`/edition/${date}`} />
          )
        }
      />
    </>
  );
}

function PersonalEdition({ slug }) {
  const [params] = useSearchParams();
  const viewToken = params.get("t");
  const teamToken = params.get("team");
  const [edition, setEdition] = useState(null);
  const [error, setError] = useState(null);
  const [flash, setFlash] = useFlash();
  const [audioOpen, setAudioOpen] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const bookmarks = useBookmarks();

  useEffect(() => {
    api
      .edition(slug, viewToken ? { t: viewToken } : teamToken ? { team: teamToken } : {})
      .then((d) => setEdition(d.edition))
      .catch(setError);
  }, [slug, viewToken, teamToken]);

  if (error) return <ErrorState error={error} title="This edition isn't available." />;
  if (!edition) return <Shimmer subscript="Loading edition…" />;

  const day = formatDay(edition.edition_date);
  const headline = edition.data.headline || "Dispatch";

  // A personal edition is private, so sharing it mints a link that works for seven days.
  const share = async () => {
    try {
      const { token } = await api.teamShare(slug);
      const origin = API_BASE || window.location.origin;
      const url = `${origin}/share/${slug}?team=${encodeURIComponent(token)}`;
      const said = await shareLink(url, headline);
      setFlash(said === "Link copied" ? "Link copied · works for 7 days" : said);
    } catch {
      setFlash("Couldn't create a share link");
    }
  };

  const forward = async () => {
    const email = prompt("Forward this edition to which email?");
    if (!email || !email.includes("@")) return;
    try {
      await api.forwardEdition(slug, email);
      setFlash(`Forwarded to ${email}`);
    } catch (err) {
      setFlash(`Forward failed: ${err.message || err}`);
    }
  };

  return (
    <>
      <PageMeta
        title={headline}
        description={edition.data.editor_note || `The Dispatch edition for ${day}.`}
      />
      <Masthead date={edition.edition_date} subscript={`Edition for ${day}`} />

      <nav aria-label="Edition actions" className="cta-strip no-print">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-end gap-2 flex-wrap">
          {flash && <span className="kicker" role="status">{flash}</span>}
          <button className="btn-ghost" onClick={() => setAudioOpen((o) => !o)}>
            {audioOpen ? "Hide audio" : "Listen"}
          </button>
          {bookmarks.authed && (
            <>
              <button className="btn-ghost" onClick={forward}>
                Forward
              </button>
              <button className="btn-primary" onClick={share}>
                Share edition
              </button>
            </>
          )}
        </div>
      </nav>

      {audioOpen && (
        <div className="max-w-6xl mx-auto px-6 mt-3">
          <div className="audio-pane">
            <p className="kicker mb-2">Audio edition · narrated</p>
            <audio
              controls
              preload="metadata"
              src={`${API_BASE}/api/editions/${slug}/audio.mp3${viewToken ? `?t=${encodeURIComponent(viewToken)}` : ""}`}
              style={{ width: "100%" }}
              hidden={audioFailed}
              onError={() => setAudioFailed(true)}
            />
            {audioFailed ? (
              <ReadAloud brief={edition.data} />
            ) : (
              <p className="font-serif-body text-muted text-sm italic mt-2">
                First play takes a few seconds to synthesize.
              </p>
            )}
          </div>
        </div>
      )}

      <BriefView
        brief={edition.data}
        prefs={{ depth: edition.data.depth }}
        bookmarks={bookmarks.authed ? bookmarks : null}
        footer={bookmarks.authed ? <LetterForm slug={slug} /> : null}
        editionSlug={slug}
      />
    </>
  );
}
