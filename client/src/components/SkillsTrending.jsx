import { useEffect, useState } from "react";
import { api } from "../lib/api.js";

export default function SkillsTrending() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .skillsTrending()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setErr(e));
    return () => {
      cancelled = true;
    };
  }, []);

  if (err) return null; // silently hide for anonymous users (401)
  if (!data) return <SkillsTrendingSkeleton />;
  if (!data.skills || data.skills.length === 0) {
    return (
      <section>
        <h3 className="rail-head">Skills moving up</h3>
        <p className="font-serif-body text-ink-dim text-sm italic">
          Read a few more editions and we'll surface what's rising in your feed.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h3 className="rail-head">Skills moving up this week</h3>
      <ul className="space-y-3">
        {data.skills.map((s, i) => (
          <li key={i} className="skill-row">
            <div className="flex items-baseline justify-between gap-3">
              <span className="skill-name font-display">{s.skill}</span>
              <span className="story-meta">{s.mentions} mentions</span>
            </div>
            {s.why && <p className="skill-why">{s.why}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SkillsTrendingSkeleton() {
  return (
    <section>
      <h3 className="rail-head">Skills moving up this week</h3>
      <ul className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <li key={i} className="space-y-2">
            <div className="shimmer h-4 w-1/2" />
            <div className="shimmer h-3 w-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}
