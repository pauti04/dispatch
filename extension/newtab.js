// Dispatch new-tab. Shows the latest public edition, or your own backend's if you set its URL.

const SITE_URL = "https://dispatch-six-rho.vercel.app";
// Newest first: the daily editions branch, then the copy bundled with the site.
const EDITION_SOURCES = [
  "https://raw.githubusercontent.com/pauti04/dispatch/editions",
  `${SITE_URL}/editions`,
];
const STORAGE_KEY = "dispatch_ext_api";
const SOURCE_LABELS = {
  hackernews: "HackerNews",
  github_trending: "GitHub",
  lobsters: "Lobsters",
  arxiv: "arXiv",
  show_hn: "Show HN",
};

function getApiUrl() {
  return localStorage.getItem(STORAGE_KEY) || "";
}

function setApiUrl(v) {
  localStorage.setItem(STORAGE_KEY, v.replace(/\/+$/, ""));
}

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${new URL(url).host} returned HTTP ${r.status}`);
  return r.json().catch(() => {
    throw new Error(`${new URL(url).host} has no edition to show yet.`);
  });
}

async function fetchBrief() {
  const api = getApiUrl();
  if (api) return getJson(`${api}/api/sample`);
  let lastError;
  for (const base of EDITION_SOURCES) {
    try {
      const { editions } = await getJson(`${base}/index.json`);
      const { date, roles } = editions[0];
      const role = roles.includes("software_engineer") ? "software_engineer" : roles[0];
      return await getJson(`${base}/${date}/${role}.json`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

function esc(s) {
  const el = document.createElement("span");
  el.textContent = String(s == null ? "" : s);
  return el.innerHTML;
}

function dateLine(brief) {
  const day = brief.edition_date || brief.generated_at.slice(0, 10);
  return new Date(`${day}T00:00:00Z`)
    .toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
    .toUpperCase();
}

function storyMeta(st) {
  const m = st.meta || {};
  if (st.source === "hackernews") return `▲ ${m.score ?? 0} · ${m.comments ?? 0} comments`;
  if (st.source === "github_trending") return `${m.language || "Repo"} · +${m.stars_today ?? 0} stars today`;
  if (st.source === "lobsters" || st.source === "show_hn") return `▲ ${m.score ?? 0} · ${m.comments ?? 0} comments`;
  if (st.source === "arxiv") return (m.categories || []).slice(0, 3).join(", ");
  return "";
}

function renderStory(st) {
  return `
    <article class="story">
      <div class="story-meta">
        ${esc(SOURCE_LABELS[st.source] || "Source")} &middot; ${esc(storyMeta(st))}
      </div>
      <h3 class="story-title"><a href="${esc(st.url)}" target="_blank" rel="noreferrer">${esc(st.title)}</a></h3>
      ${st.tldr ? `<p class="story-tldr">${esc(st.tldr)}</p>` : ""}
      ${st.why_it_matters ? `<p class="story-why">— ${esc(st.why_it_matters)}</p>` : ""}
    </article>`;
}

function renderBrief(brief, root) {
  const pickRef = brief?.editor_pick;
  const allStories = (brief?.sections || []).flatMap((s) => s.stories || []);
  const pick = pickRef ? allStories.find((st) => st.ref === pickRef) : null;

  const sectionsHtml = (brief?.sections || [])
    .map((sec) => {
      const stories = (sec.stories || []).filter((st) => st.ref !== pickRef);
      if (!stories.length) return "";
      return `
        <section class="topic">
          <span class="eyebrow">${esc(sec.topic)}</span>
          ${stories.map((st) => renderStory(st)).join("")}
        </section>`;
    })
    .join("");

  root.innerHTML = `
    ${brief.headline ? `<section class="lede">
      <p class="eyebrow">The lede</p>
      <h2 class="headline">${esc(brief.headline)}</h2>
      ${brief.editor_note ? `<p class="editor-note">${esc(brief.editor_note)}<br><span class="kicker">— The Editor</span></p>` : ""}
    </section>` : ""}

    ${pick ? `<div class="pick-banner"><div class="pick-label">The Editor's Pick</div>${renderStory(pick)}</div>` : ""}

    ${sectionsHtml}
  `;
}

function renderError(msg, root) {
  root.innerHTML = `
    <div class="error">
      <p class="kicker" style="margin-bottom:12px">Couldn't load Dispatch</p>
      <p>${esc(msg)}</p>
      <p style="margin-top:24px"><a href="#" id="reload-btn" style="color:var(--spot)">Retry</a></p>
    </div>`;
  document.getElementById("reload-btn")?.addEventListener("click", (e) => { e.preventDefault(); load(); });
}

function renderSettings(root) {
  const current = getApiUrl();
  root.innerHTML = `
    <div class="settings">
      <label for="api-url">Your own Dispatch backend (leave empty for the public edition)</label>
      <input id="api-url" type="text" value="${esc(current)}" placeholder="https://your-dispatch.onrender.com" />
      <button id="save-api" class="save-btn">Save & reload</button>
    </div>`;
  document.getElementById("save-api").addEventListener("click", () => {
    setApiUrl(document.getElementById("api-url").value.trim());
    location.reload();
  });
}

async function load() {
  const root = document.getElementById("content");
  document.getElementById("open-app").href = `${SITE_URL}/today`;

  try {
    const brief = await fetchBrief();
    document.getElementById("date").textContent = dateLine(brief);
    renderBrief(brief, root);
  } catch (err) {
    renderError(err.message, root);
  }
}

document.getElementById("settings-btn").addEventListener("click", (e) => {
  e.preventDefault();
  renderSettings(document.getElementById("content"));
});

load();
