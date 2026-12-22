// Checks the exact tools and versions a team runs against public records, and boils what it finds
// down to one instruction per tool, in an order that works. Support dates come from endoflife.date, security records from
// OSV.dev, published and retired packages from npm, PyPI and Packagist. It runs in the reader's
// browser, with no server and no language model: every statement is a record or arithmetic on one.

import { arrange } from "./upgrade-order.js";
import { compareVersions, supportRange } from "./versions.js";

const EOL = "https://endoflife.date/api/v1";
const OSV = "https://api.osv.dev/v1/query";
const NPM = "https://registry.npmjs.org";
const PYPI = "https://pypi.org/pypi";
const PACKAGIST = "https://packagist.org/packages/list.json";

export const MAX_TOOLS = 150;
const AT_ONCE = 12;
const SOON_DAYS = 180;
const NOW_DAYS = 30;
const DAY = 86_400_000;

/* ─── Reading the list ─────────────────────────────────────── */

const LINE = /^(.+?)(?:\s*(===?|>=|~=|=|:|@)\s*|\s+)[\^~]?v?(\d[\w.+-]*)(?:\s.*)?$/i;

/** A lockfile says exactly what is installed. Only the packages the project asks for are checked. */
function parseLockfile({ packages }) {
  const root = packages[""] || {};
  const tools = Object.keys({ ...root.dependencies, ...root.devDependencies })
    .map((name) => ({ name, version: packages[`node_modules/${name}`]?.version, ecosystem: "npm" }))
    .filter((t) => t.version);
  return { tools, skipped: [], isRange: false };
}

/** composer.json gives ranges, composer.lock what is installed. Extensions such as ext-json are part of PHP. */
function parseComposer(file) {
  const isRange = !Array.isArray(file.packages);
  const wanted = isRange
    ? Object.entries({ ...file.require, ...file["require-dev"] })
    : [...file.packages, ...(file["packages-dev"] || [])].map((p) => [p.name, p.version]);
  const tools = [];
  const skipped = [];
  const php = String(file.require?.php || file.platform?.php || "").match(/\d+(?:\.\d+)*/)?.[0];
  if (php) tools.push({ name: "php", version: php });
  for (const [name, range] of wanted) {
    if (!name.includes("/")) continue;
    const version = String(range).match(/^[\^~>=v\s]*(\d[\w.+-]*)/)?.[1];
    if (!version) skipped.push(name);
    else tools.push({ name, version: isRange ? [...version.split("."), "0", "0"].slice(0, 3).join(".") : version, ecosystem: "Packagist" });
  }
  return { tools, skipped, isRange };
}

function parseJson(text) {
  const pkg = JSON.parse(text);
  if (pkg.require || Array.isArray(pkg.packages)) return parseComposer(pkg);
  if (pkg.lockfileVersion && pkg.packages) return parseLockfile(pkg);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const tools = [];
  const skipped = [];
  for (const [name, range] of Object.entries(deps)) {
    // Only plain version ranges. A workspace, file or git dependency isn't in any public record.
    const version = String(range).match(/^(?:npm:\S+@)?[\^~>=v\s]*(\d[\w.+-]*)/)?.[1];
    if (version) tools.push({ name, version, ecosystem: "npm" });
    else skipped.push(name);
  }
  const node = String(pkg.engines?.node || "").match(/\d+(?:\.\d+)*/)?.[0];
  if (node) tools.unshift({ name: "nodejs", version: node });
  return { tools, skipped, isRange: true };
}

const PREFIXES = { "npm:": "npm", "composer:": "Packagist" };

/** Reads a package.json or composer.json, either one's lockfile, or a list with one tool and version per line ("k8s 1.35"). */
export function parseStack(text) {
  const input = String(text || "").trim();
  if (input.startsWith("{")) return parseJson(input);
  const tools = [];
  const skipped = [];
  for (const raw of input.split(/[\n,;]+/)) {
    const line = raw.replace(/(^|\s)(#|\/\/).*$/, "").replace(/^\s*[-*•]\s+/, "").trim();
    if (!line) continue;
    const [, name, sign, version] = line.match(LINE) || [];
    const prefix = name && Object.keys(PREFIXES).find((p) => name.startsWith(p));
    if (prefix) tools.push({ name: name.slice(prefix.length), version, ecosystem: PREFIXES[prefix] });
    else if (!name) skipped.push(line);
    else tools.push({ name: name.trim(), version, ...(sign === "==" && { ecosystem: "PyPI" }), ...(sign === "@" && { hint: "npm" }) });
  }
  return { tools, skipped, isRange: false };
}

/** The list as one line, for a link that reopens the same check. */
export const formatStack = (tools) =>
  tools
    .map((t) => {
      if (t.ecosystem === "PyPI") return `${t.name}==${t.version}`;
      const prefix = Object.keys(PREFIXES).find((p) => PREFIXES[p] === t.ecosystem) || "";
      return `${prefix}${t.name}@${t.version}`;
    })
    .join(",");

/* ─── Versions ─────────────────────────────────────────────── */

const isExact = (tool) => tool.version.split(".").length >= 3 || (tool.ecosystem === "PyPI" && tool.version.includes("."));

const releaseFor = (releases, version) =>
  releases
    .filter((r) => version === r.name || version.startsWith(`${r.name}.`))
    .sort((a, b) => b.name.length - a.name.length)[0];

/* ─── Public records ───────────────────────────────────────── */

const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9+#]/g, "");

const ECOSYSTEMS = { npm: "npm", pypi: "PyPI", gem: "RubyGems", composer: "Packagist", nuget: "NuGet" };

function packageOf(id) {
  const [, type, name] = id.match(/^pkg:(\w+)\/([^?]+?)(?:@[^/]*)?(?:\?.*)?$/) || [];
  return ECOSYSTEMS[type] && { ecosystem: ECOSYSTEMS[type], name: decodeURIComponent(name) };
}

const sameName = (a, b) => a.toLowerCase().replace(/[_.]/g, "-") === b.toLowerCase().replace(/[_.]/g, "-");

function advisoryFrom(vuln, pkg, version) {
  let fixed = null; // the fix for this line, or failing that the first one in a later line
  let later = null;
  for (const affected of vuln.affected || []) {
    if (!sameName(affected.package?.name || "", pkg.name)) continue;
    for (const { events = [], type } of affected.ranges || []) {
      if (type === "GIT") continue;
      let from = null;
      for (const event of events) {
        if (event.introduced !== undefined) from = event.introduced;
        const inside = from !== null && compareVersions(version, from) >= 0;
        if (!event.fixed) continue;
        if (compareVersions(version, event.fixed) < 0) {
          if (inside) fixed = event.fixed;
          else if (!later || compareVersions(event.fixed, later) < 0) later = event.fixed;
        }
        from = null;
      }
    }
  }
  const severity = vuln.id.startsWith("MAL-") ? "CRITICAL" : vuln.database_specific?.severity || "UNRATED";
  return { id: vuln.id, aliases: vuln.aliases || [], severity, fixed: fixed || later };
}

/** One entry per problem. The same one is often filed under several ids; keep the rated record. */
function dedupe(advisories) {
  const kept = [];
  const rated = [...advisories].sort((a, b) => (a.severity === "UNRATED") - (b.severity === "UNRATED"));
  for (const a of rated) {
    const ids = [a.id, ...a.aliases];
    if (!kept.some((k) => [k.id, ...k.aliases].some((id) => ids.includes(id)))) kept.push(a);
  }
  return kept;
}

const retirement = (note) =>
  note ? `Its maintainers have retired this version: “${note.length > 160 ? `${note.slice(0, 160)}…` : note}”` : "";

/** What a package asks for, by the id of the tool it asks it of. */
const stated = (ranges) => Object.fromEntries(Object.entries(ranges).map(([on, range]) => [on, { range, says: readable(range) }]));
/** A range without its pre-releases, lower bound first. */
const readable = (range) =>
  range
    .split("||")
    .filter((option, _, all) => all.length === 1 || !/\d-[a-z]/i.test(option))
    .map((option) => (option.includes(",") ? option.split(",").map((p) => p.trim()).sort((a, b) => b.startsWith(">") - a.startsWith(">")).join(", ") : option.trim()))
    .join(" or ");
const prefixed = (peers) => Object.fromEntries(Object.entries(peers || {}).map(([name, range]) => [`npm:${name}`, range]));

// endoflife.date's support tables, by the product each one is about.
const TABLES = { php: "php", python: "python", kubernetes: "kubernetes", k8s: "kubernetes", laravel: "laravel", django: "django", springboot: "spring-boot", istio: "istio" };

function tableNeeds(release, version) {
  const needs = {};
  for (const [field, cell] of Object.entries(release?.custom || {})) {
    const on = TABLES[field.match(/^supported(\w+?)Versions?$/i)?.[1].toLowerCase()];
    const range = on && cell && supportRange(cell, version);
    if (range) needs[on] = { range, says: String(cell).replace(/\s*\(.*\)/, "") };
  }
  return needs;
}

function openRecords(fetchImpl) {
  const json = async (url, init) => {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${new URL(url).hostname} returned HTTP ${res.status}`);
    return res.json();
  };
  let index;
  const vendors = new Map();
  return {
    async identify(tool) {
      index ??= Promise.all([json(`${EOL}/products/`), json(`${EOL}/identifiers/purl/`)]).then(([products, purls]) => {
        const byName = new Map();
        for (const p of products.result) for (const n of [p.label, ...p.aliases, p.name]) byName.set(plain(n), p.name);
        const byPackage = new Map();
        for (const { identifier, product } of purls.result) {
          const pkg = packageOf(identifier);
          if (pkg) byPackage.set(`${pkg.ecosystem}:${pkg.name.toLowerCase()}`, product.name);
        }
        return { byName, byPackage };
      });
      const { byName, byPackage } = await index;
      const asPackage = (ecosystem) => byPackage.get(`${ecosystem}:${tool.name.toLowerCase()}`);
      const slug = tool.ecosystem ? asPackage(tool.ecosystem) : byName.get(plain(tool.name)) || asPackage("npm") || asPackage("PyPI");
      return slug ? (await json(`${EOL}/products/${slug}/`)).result : null;
    },
    async advisories(pkg, version) {
      const body = JSON.stringify({ package: pkg, version });
      const found = await json(OSV, { method: "POST", headers: { "Content-Type": "application/json" }, body });
      return dedupe((found?.vulns || []).filter((v) => !v.withdrawn).map((v) => advisoryFrom(v, pkg, version)));
    },
    /** The registry's entry for one version: null if it was never published. */
    async published(pkg, version) {
      if (pkg.ecosystem === "npm") {
        const release = await json(`${NPM}/${pkg.name.replace("/", "%2F")}/${version}`);
        const asked = { ...prefixed(release?.peerDependencies), ...(release?.engines?.node && { nodejs: release.engines.node }) };
        return release && { retired: retirement(typeof release.deprecated === "string" && release.deprecated), needs: stated(asked) };
      }
      if (pkg.ecosystem === "PyPI") {
        const release = await json(`${PYPI}/${pkg.name}/${version}/json`);
        const { yanked, yanked_reason, requires_python } = release?.info || {};
        return release && { retired: retirement(yanked && (yanked_reason || "withdrawn from PyPI")), needs: stated(requires_python ? { python: requires_python } : {}) };
      }
      if (pkg.ecosystem === "Packagist") {
        const [vendor] = pkg.name.split("/");
        if (!vendors.has(vendor)) vendors.set(vendor, json(`${PACKAGIST}?vendor=${vendor}&fields[]=abandoned`));
        const found = (await vendors.get(vendor))?.packages?.[pkg.name.toLowerCase()];
        const instead = typeof found?.abandoned === "string" ? ` and suggest ${found.abandoned}` : "";
        return found ? { retired: found.abandoned ? `Its maintainers have abandoned it${instead}.` : "" } : null;
      }
      return { retired: "" };
    },
  };
}

/* ─── From records to one instruction ──────────────────────── */

const SEVERE = ["CRITICAL", "HIGH"];

export const longDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function severityLine(advisories) {
  if (advisories.length === 1) {
    const [{ severity }] = advisories;
    return `1 known security issue affects it${severity === "UNRATED" ? "" : `, rated ${severity.toLowerCase()}`}.`;
  }
  const count = (s) => advisories.filter((a) => a.severity === s).length;
  const parts = [["CRITICAL", "critical"], ["HIGH", "high"]].map(([s, word]) => [count(s), word]).filter(([n]) => n);
  const rated = parts.map(([n, word]) => `${n} rated ${word}`).join(" and ");
  return `${advisories.length} known security issues affect it${rated ? `, ${rated}` : ""}.`;
}

/** The releases worth moving up to: newest first, with long-term ones ahead where a project has them. */
function supportedReleases(releases, current) {
  const newer = releases.slice(0, releases.indexOf(current)).filter((r) => r.isMaintained && !r.isEol && compareVersions(r.name, current.name) >= 0);
  return [...newer.filter((r) => r.isLts), ...newer.filter((r) => !r.isLts)];
}

/** Where a release stands: days of support left, and whether it has ended or is about to. */
function standing(release, today) {
  const daysLeft = release?.eolFrom ? Math.round((Date.parse(release.eolFrom) - Date.parse(today)) / DAY) : null;
  const ended = Boolean(release?.isEol) || (daysLeft !== null && daysLeft < 0);
  return { daysLeft, ended, ending: !ended && daysLeft !== null && daysLeft <= SOON_DAYS };
}

const newestFix = (advisories) => advisories.map((a) => a.fixed).filter(Boolean).sort(compareVersions).at(-1);

/**
 * The version that clears the most known issues: the newest patch of the same line if that is
 * enough. It is looked up as well, so a fix that has a hole of its own is never the advice.
 */
async function findUpgrade({ pkg, advisories, product, records }) {
  const newestPatch = (version) => {
    const latest = product && releaseFor(product.releases, version)?.latest?.name;
    return latest && compareVersions(latest, version) > 0 ? latest : version;
  };
  let fix = newestFix(advisories);
  if (!fix) return null;
  for (let step = 0; ; step++) {
    const version = newestPatch(fix);
    const left = await records.advisories(pkg, version);
    fix = newestFix(left);
    if (!fix || step === 3) return { version, left: left.length };
  }
}

const PAGES = { npm: "https://www.npmjs.com/package/", PyPI: "https://pypi.org/project/", Packagist: "https://packagist.org/packages/" };

/**
 * Turns the records for one tool into { when: "now" | "soon" | "fine", do, why[], by, after, links[] }.
 * Known serious holes and ended support come first; dates inside six months come next.
 */
export function judge({ tool, label, product, release, pkg, advisories, upgrade, retired, successor, forced, stuck, outgrown, notes, after }, today) {
  const why = [];
  const links = [];
  const { daysLeft, ended, ending } = standing(release, today);
  const latest = release?.latest;
  const found = advisories || [];
  const severe = found.filter((a) => SEVERE.includes(a.severity)).length;

  let act = "";
  let by = null;
  if (upgrade) {
    act = `Upgrade ${label} ${tool.version} to ${upgrade.version}`;
    why.push(severityLine(found), upgrade.left ? `${upgrade.left} still ${upgrade.left === 1 ? "has" : "have"} no fix after that.` : `${upgrade.version} has no known issues.`);
    if (parseInt(upgrade.version, 10) !== parseInt(tool.version, 10)) why.push("It's a major version, so read the upgrade notes first.");
  } else if (found.length) {
    act = `Look for a way off ${label} ${tool.version}`;
    why.push(severityLine(found), "No fixed version has been published.");
  }
  if (ended || ending) {
    const date = release.eolFrom ? ` ${longDate(release.eolFrom)}` : "";
    const line = `Support for ${release.name} ${ended ? "ended" : "ends"}${date}.`;
    if (!act) act = successor && !stuck ? `Move ${label} ${release.name} to ${successor.name}` : `Plan a ${stuck ? "way off" : "replacement for"} ${label} ${release.name}`;
    const covered = upgrade && successor && upgrade.version.startsWith(`${successor.name}.`);
    why.push(upgrade && successor && !covered ? `${line} Plan the move to ${successor.name} next.` : line);
    if (ending && !found.length) by = release.eolFrom;
  }
  if (outgrown && !act) act = `Plan a way off ${label} ${release?.name || tool.version}`;
  if (forced && !act) act = `Move ${label} ${release.name} to ${successor.name}`;
  if (retired && !upgrade) {
    act ||= `Replace ${label} ${tool.version}`;
    why.push(retired);
  }
  // Where security records can't be checked, falling behind on patches is the thing to act on.
  if (!act && !advisories && latest?.name.startsWith(`${release.name}.`) && tool.version !== release.name && compareVersions(tool.version, latest.name) < 0) {
    act = `Update ${label} ${tool.version} to ${latest.name}`;
    why.push(`${latest.name} is the newest ${release.name} release${latest.date ? `, from ${longDate(latest.date)}` : ""}.`);
  }
  if (!act) {
    if (release?.eolFrom) why.push(`Supported until ${longDate(release.eolFrom)}.`);
    if (advisories) why.push("No known security issues.");
  }
  why.push(...notes);
  // Say what was not looked at, so silence never passes for a clean bill of health.
  if (!advisories) why.push(pkg ? "Give the full version, like 1.2.3, to check for security issues." : "We can't check this one for security issues.");

  if (found.length) links.push({ text: "Security records", href: `https://osv.dev/list?q=${encodeURIComponent(pkg.name)}&ecosystem=${pkg.ecosystem}` });
  if (latest?.link && act.endsWith(` ${latest.name}`)) links.push({ text: `Release notes for ${latest.name}`, href: latest.link });
  if (release) links.push({ text: "Support dates", href: product.links.html });
  if (retired && !upgrade) links.push({ text: "Package page", href: PAGES[pkg.ecosystem] + pkg.name });

  return { when: severe || ended || (by && daysLeft <= NOW_DAYS) ? "now" : act ? "soon" : "fine", label, version: tool.version, do: act, why, by, after, links, severe };
}

const HINT = "Not one we recognise. Write npm packages as name@1.2.3 and Python ones as name==1.2.3.";

async function lookUp(tool, records, today) {
  const product = await records.identify(tool);
  const release = product && releaseFor(product.releases, tool.version);
  const packages = (product?.identifiers || []).filter((i) => i.type === "purl").map((i) => packageOf(i.id)).filter(Boolean);
  const ecosystem = tool.ecosystem || (!product && tool.hint);
  let pkg = ecosystem ? { ecosystem, name: tool.name } : packages.find((p) => sameName(p.name, tool.name)) || packages[0];
  if (!product && !pkg) return { unknown: HINT };

  let entry = null;
  if (pkg && isExact(tool)) {
    entry = await records.published(pkg, tool.version);
    if (!entry && !release) return { unknown: `Version ${tool.version} isn't on ${pkg.ecosystem}. Private packages can't be checked.` };
    if (!entry) pkg = null;
  }
  if (!entry && !release) return { unknown: product ? `We couldn't match ${tool.version} to a release of ${product.label}.` : "Give the full version, like 1.2.3." };

  const advisories = entry && (await records.advisories(pkg, tool.version));
  const upgrade = advisories?.length ? await findUpgrade({ pkg, advisories, product, records }) : null;
  const { ended, ending } = standing(release, today);
  const successor = (ended || ending) && supportedReleases(product.releases, release)[0];
  const covered = !successor || upgrade?.version.startsWith(`${successor.name}.`);
  const goal = (covered ? upgrade?.version : successor.latest?.name) || null;
  // "node 22" means some 22, so give it the benefit of the newest one.
  const at = isExact(tool) ? tool.version : release?.latest?.name || tool.version;
  const facts = {
    tool, at, product, release, pkg, advisories, upgrade, successor, goal,
    label: product?.label || pkg?.name || tool.name,
    name: release?.name || tool.version,
    goalName: covered ? upgrade?.version : successor.name,
    nextName: upgrade?.version || successor?.name,
    immediate: covered || !upgrade, // the instruction already goes all the way
    ids: [product?.name, pkg && `${pkg.ecosystem}:${pkg.name}`].filter(Boolean),
    retired: entry?.retired || "",
    here: { ...entry?.needs, ...tableNeeds(release, at) },
    notes: [],
    after: [],
  };
  facts.there = goal ? await needsAt(facts, goal, records) : facts.here;
  facts.next = facts.immediate ? facts.there : await needsAt(facts, upgrade.version, records);
  return facts;
}

/** What a tool will need of the others once it is at this version. */
async function needsAt({ product, pkg }, version, records) {
  const entry = ["npm", "PyPI"].includes(pkg?.ecosystem) && (await records.published(pkg, version));
  return { ...entry?.needs, ...tableNeeds(product && releaseFor(product.releases, version), version) };
}

/** The same list, with whatever has to move first ahead of what is waiting for it. */
function inOrder(items) {
  const placed = new Set();
  const place = (item, path) => {
    if (path.includes(item)) return;
    for (const first of items.filter((i) => item.after.includes(i.label))) place(first, [...path, item]);
    placed.add(item);
  };
  for (const item of items) place(item, []);
  return [...placed];
}

/**
 * Checks every tool, then how they fit together. `unknown` lists what couldn't be identified,
 * `failed` records that didn't load, and `compared` the pairs whose versions were compared.
 */
export async function checkStack(tools, { fetch: fetchImpl = (...args) => fetch(...args), today = new Date().toISOString().slice(0, 10) } = {}) {
  const records = openRecords(fetchImpl);
  const result = { now: [], soon: [], fine: [], unknown: [], failed: [], compared: [] };
  const queue = tools.slice(0, MAX_TOOLS);
  const found = [];
  const work = async () => {
    for (let tool = queue.shift(); tool; tool = queue.shift()) {
      try {
        const facts = await lookUp(tool, records, today);
        if (facts.unknown) result.unknown.push({ ...tool, reason: facts.unknown });
        else found.push(facts);
      } catch (err) {
        result.failed.push({ ...tool, reason: err.message });
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  result.compared = await arrange(found, {
    // Only a move to another release line can be changed; a security fix is where it is.
    lines: (f) =>
      f.release && !(f.upgrade && f.immediate)
        ? supportedReleases(f.product.releases, f.release).map((r) => ({ name: r.name, version: r.latest?.name || r.name, release: r }))
        : [],
    needsAt: (f, version) => needsAt(f, version, records),
  });
  const items = found.map((f) => judge(f, today));
  const hurry = (item) => {
    for (const first of items.filter((i) => item.after.includes(i.label) && i.when === "soon")) {
      first.when = "now";
      hurry(first);
    }
  };
  for (const item of items) if (item.when === "now") hurry(item);
  for (const item of items) result[item.when].push(item);
  result.now.sort((a, b) => b.severe - a.severe || a.label.localeCompare(b.label));
  result.soon.sort((a, b) => (a.by || "9999").localeCompare(b.by || "9999") || a.label.localeCompare(b.label));
  result.now = inOrder(result.now);
  result.soon = inOrder(result.soon);
  for (const list of [result.fine, result.unknown, result.failed]) {
    list.sort((a, b) => (a.label || a.name).localeCompare(b.label || b.name));
  }
  return result;
}
