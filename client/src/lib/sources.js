const SOURCES = {
  hackernews: { label: "HackerNews", tag: "hn" },
  github_trending: { label: "GitHub", tag: "gh" },
  lobsters: { label: "Lobsters", tag: "lo" },
  arxiv: { label: "arXiv", tag: "ax" },
  show_hn: { label: "Show HN", tag: "hn" },
};

export const sourceLabel = (id) => SOURCES[id]?.label || "Source";
export const sourceTag = (id) => SOURCES[id]?.tag || "";

/** How many stories the editor read for a brief, and from how many sources. */
export function scanned(counts = {}) {
  const { clusters, whos_hiring, layoffs, ...stories } = counts;
  const read = Object.values(stories).filter((n) => n > 0);
  return { stories: read.reduce((a, b) => a + b, 0), sources: read.length };
}
