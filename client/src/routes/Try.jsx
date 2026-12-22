import { useRef, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Masthead from "../components/Masthead.jsx";
import OnboardingFlow from "../components/OnboardingFlow.jsx";
import OnboardingTour from "../components/OnboardingTour.jsx";
import BriefView from "../components/BriefView.jsx";
import DemoModeNotice from "../components/DemoModeNotice.jsx";
import { api, IS_STATIC_ONLY } from "../lib/api.js";
import { formatDay } from "../lib/dates.js";
import { listPublicEditions } from "../lib/editions.js";
import { track, events } from "../lib/analytics.js";
import { ROLES, roleLabel, skillLabel } from "../topics.js";

const LS_KEY = "dispatch.prefs.v2";

function loadPrefs() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function savePrefs(p) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(p));
  } catch {}
}

function LiveComposing({ text, checking }) {
  // Show only the last ~600 chars of streaming text, in a tasteful editorial pane
  const tail = text.length > 600 ? "…" + text.slice(-600) : text;
  return (
    <>
      <Masthead subscript="The press is composing your edition…" />
      <main id="main" tabIndex={-1} className="max-w-3xl mx-auto px-6 py-12">
        <div className="text-center mb-8">
          <p className="eyebrow mb-3" role="status">{checking ? "Live · fact check" : "Live · composing"}</p>
          <h2 className="font-display text-3xl md:text-4xl text-ink leading-tight mb-3">
            {checking ? "Checking it against the articles." : "The editor is reading the wires."}
          </h2>
          <p className="font-serif-body text-ink-dim italic">
            {checking
              ? "Every line has to be backed by the article it came from. What can't be proven is cut."
              : "Opening the articles behind today's stories, then writing."}
          </p>
        </div>
        <div className="live-composing-pane">
          <div className="kicker text-center mb-3">Editor's draft, as it's written</div>
          <pre className="live-composing-text">{tail || "Reading sources…"}</pre>
          <div className="live-cursor" aria-hidden>
            <span />
            <span />
            <span />
          </div>
        </div>
      </main>
    </>
  );
}

/** Without a backend there is nothing to compose with, but the day's edition exists for several roles. */
function PickRole() {
  const [latest, setLatest] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    listPublicEditions().then(([first]) => setLatest(first)).catch(() => setFailed(true));
  }, []);

  if (failed || latest?.roles.length === 1) {
    return <DemoModeNotice feature="Composing a brief on the spot" subscript="Try · demo mode" />;
  }
  return (
    <>
      <Masthead date={latest?.date} subscript="One day, read for your role" />
      <main id="main" tabIndex={-1} className="max-w-3xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <p className="eyebrow mb-3">Who's reading?</p>
          <h2 className="font-display text-4xl md:text-5xl text-ink leading-tight mb-3">
            Pick your role.
          </h2>
          <p className="font-serif-body text-ink-dim text-lg leading-relaxed">
            {latest
              ? `The same wires, edited ${latest.roles.length} ways for ${formatDay(latest.date)}.`
              : "Fetching the latest edition…"}
          </p>
        </div>
        <ul className="grid md:grid-cols-2 gap-3">
          {ROLES.filter((r) => latest?.roles.includes(r.id)).map((r) => (
            <li key={r.id}>
              <Link to={`/today?role=${r.id}`} className="archive-card h-full">
                <h3 className="archive-headline">{r.label}</h3>
                <p className="archive-note">{r.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

export default function Try() {
  return IS_STATIC_ONLY ? <PickRole /> : <Compose />;
}

function Compose() {
  const initial = loadPrefs();
  const [prefs, setPrefs] = useState(null);
  const [brief, setBrief] = useState(null);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => () => abortRef.current?.(), []);

  const generate = (p) => {
    setError(null);
    setPrefs(p);
    savePrefs(p);
    setStreamText("");
    setChecking(false);
    setStreaming(true);

    abortRef.current = api.streamBrief(
      {
        role: p.role,
        skill_level: p.skill_level,
        domains: p.domains,
        depth: p.depth,
        exclude_topics: p.exclude_topics,
      },
      {
        onDelta: (chunk) => setStreamText((t) => t + chunk),
        onChecking: () => setChecking(true),
        onComplete: (data) => {
          setBrief(data);
          setStreaming(false);
          track(events.BRIEF_GENERATED, {
            role: p.role,
            skill_level: p.skill_level,
            depth: p.depth,
            domains_count: (p.domains || []).length,
            sections_count: data.sections?.length || 0,
            stories_count: (data.sections || []).reduce((n, s) => n + s.stories.length, 0),
          });
        },
        onError: (err) => {
          setError(String(err.message || err));
          setStreaming(false);
        },
      }
    );
  };

  const goToSignup = () => {
    if (prefs) savePrefs(prefs);
    navigate("/signup");
  };

  if (streaming && !brief) return <LiveComposing text={streamText} checking={checking} />;

  if (error) {
    return (
      <>
        <Masthead subscript="The press has jammed" />
        <main id="main" tabIndex={-1} className="max-w-2xl mx-auto px-6 py-16 text-center">
          <p className="eyebrow mb-4">A problem at the press</p>
          <h2 className="font-display text-3xl text-ink mb-4">We couldn't compose the preview.</h2>
          <p className="text-lg text-muted break-words mb-8">{error}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/today" className="btn-primary">
              Read today's edition
            </Link>
            <button className="btn-ghost" onClick={() => setError(null)}>
              Try again
            </button>
          </div>
        </main>
      </>
    );
  }

  if (!brief) {
    return (
      <>
        <Masthead subscript="Build your edition · no signup needed" />
        <main id="main" tabIndex={-1} className="max-w-4xl mx-auto px-6 py-12">
          <OnboardingFlow
            initial={initial}
            onSubmit={generate}
            submitLabel="Show me today's brief →"
          />
        </main>
      </>
    );
  }

  return (
    <>
      <Masthead subscript="Preview · fresh from the wire" />

      <nav aria-label="Subscribe" className="cta-strip no-print">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <p className="font-serif-body italic text-ink-dim text-sm">
            Like this? Get one every weekday morning, tuned to your role.
          </p>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => setBrief(null)}>
              Adjust beats
            </button>
            <button className="btn-primary" onClick={goToSignup}>
              Get this every morning →
            </button>
          </div>
        </div>
      </nav>

      <BriefView
        brief={brief}
        prefs={prefs}
        header={
          prefs && (
            <p className="text-center font-serif-body text-ink-dim italic">
              Tuned for a <strong className="not-italic text-ink">{roleLabel(prefs.role)}</strong>{" "}
              at the <strong className="not-italic text-ink">{skillLabel(prefs.skill_level)}</strong>{" "}
              level.
            </p>
          )
        }
      />

      <OnboardingTour />
    </>
  );
}
