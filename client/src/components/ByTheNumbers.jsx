import { scanned, sourceLabel } from "../lib/sources.js";

export default function ByTheNumbers({ brief }) {
  const stories = brief.sections.flatMap((s) => s.stories);
  const bySource = {};
  for (const st of stories) bySource[st.source] = (bySource[st.source] || 0) + 1;
  const mostDebated = stories
    .filter((st) => st.meta?.comments > 0)
    .sort((a, b) => b.meta.comments - a.meta.comments)[0];

  const items = [
    { n: scanned(brief.counts).stories, l: "Stories scanned" },
    { n: stories.length, l: "Selected" },
    ...Object.entries(bySource)
      .sort((a, b) => b[1] - a[1])
      .map(([source, n]) => ({ n, l: `From ${sourceLabel(source)}` })),
  ];
  if (mostDebated) {
    items.push({
      n: mostDebated.meta.comments,
      l: "Comments on the most debated",
    });
  }

  return (
    <section>
      <h3 className="rail-head">By the numbers</h3>
      <ul className="numbers">
        {items.map((it) => (
          <li key={it.l}>
            {it.l} <b>{it.n}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
