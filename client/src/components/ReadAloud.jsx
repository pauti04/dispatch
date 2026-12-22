import { useEffect, useState } from "react";

const speech = typeof window !== "undefined" ? window.speechSynthesis : null;

// Chrome cuts off long utterances, so each line is spoken on its own.
function linesOf(brief) {
  const stories = (brief.sections || []).flatMap((s) => [
    `${s.topic}.`,
    ...s.stories.flatMap((st) => [`${st.title}.`, st.tldr, st.why_it_matters]),
  ]);
  return [brief.headline, brief.editor_note, brief.take, ...stories].filter(Boolean);
}

/** Reads the edition with the browser's own voice. Needs no server and no audio file. */
export default function ReadAloud({ brief, className = "btn-ghost" }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => speech?.cancel(), []);
  if (!speech) return null;

  const toggle = () => {
    speech.cancel();
    if (playing) return setPlaying(false);
    const lines = linesOf(brief).map((line) => new SpeechSynthesisUtterance(line));
    lines.at(-1).onend = () => setPlaying(false);
    lines.forEach((u) => speech.speak(u));
    setPlaying(true);
  };

  return (
    <button className={className} onClick={toggle} aria-pressed={playing}>
      {playing ? "Stop reading" : "Read aloud"}
    </button>
  );
}
