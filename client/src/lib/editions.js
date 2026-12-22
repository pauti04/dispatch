// The public daily editions: static JSON written by server/scripts/publish-edition.js. New ones land
// on the repository's `editions` branch. The copy bundled with the site covers for it when that
// can't be reached.

const BUNDLED = "/editions";
const PUBLISHED =
  import.meta.env.VITE_EDITIONS_URL ??
  "https://raw.githubusercontent.com/pauti04/dispatch/editions";
const DEFAULT_ROLE = "software_engineer";

async function getJson(url, timeoutMs) {
  const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`${url} returned HTTP ${r.status}`);
  return r.json();
}

async function readIndex(base, timeoutMs) {
  const { editions } = await getJson(`${base}/index.json`, timeoutMs);
  return editions.map((e) => ({ ...e, base }));
}

let index = null;

/** Every public edition, newest first. Fetched once per visit. */
export function listPublicEditions() {
  index ??= Promise.all([
    readIndex(BUNDLED, 10_000),
    PUBLISHED ? readIndex(PUBLISHED, 3_000).catch(() => []) : [],
  ])
    .then((lists) => {
      const byDate = new Map(lists.flat().map((e) => [e.date, e]));
      return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
    })
    .catch((err) => {
      index = null;
      throw err;
    });
  return index;
}

/** One public edition: the latest by default, for the default role unless another was published. */
export async function loadPublicEdition({ date, role } = {}) {
  const editions = await listPublicEditions();
  const edition = date ? editions.find((e) => e.date === date) : editions[0];
  if (!edition) throw new Error(date ? `No edition was published on ${date}.` : "No editions yet.");
  const chosen = [role, DEFAULT_ROLE].find((r) => edition.roles.includes(r)) || edition.roles[0];
  const brief = await getJson(`${edition.base}/${edition.date}/${chosen}.json`, 10_000);
  return { ...brief, edition_date: edition.date, role: chosen, roles: edition.roles };
}
