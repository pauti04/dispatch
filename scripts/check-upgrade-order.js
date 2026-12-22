// Follows the stack check's advice on random stacks built from endoflife.date's real support tables,
// in every order the advice allows, and counts the steps that break a pair of tools that worked.
//
//   node scripts/check-upgrade-order.js [seed] [stacks]
//
// STACK_LIB=path/to/stack.js tries another version of the checker on the same stacks.

import { pathToFileURL } from "node:url";
import { satisfies, supportRange } from "../client/src/lib/versions.js";

const lib = process.env.STACK_LIB ? pathToFileURL(process.env.STACK_LIB).href : "../client/src/lib/stack.js";
const { checkStack } = await import(lib);
let seed = Number(process.argv[2] || 1);
const wanted = Number(process.argv[3] || 400);
const today = new Date().toISOString().slice(0, 10);

const res = await fetch("https://endoflife.date/api/v1/products/full/", { signal: AbortSignal.timeout(60_000) });
if (!res.ok) throw new Error(`endoflife.date returned HTTP ${res.status}`);
const { result: products } = await res.json();
const bySlug = new Map(products.map((p) => [p.name, p]));

const ON = { php: "php", python: "python", kubernetes: "kubernetes", k8s: "kubernetes", laravel: "laravel", django: "django" };
const newest = (slug, name) => bySlug.get(slug).releases.find((r) => r.name === name)?.latest?.name || name;

/** What one release says it needs of the others: [slug, range] pairs. */
function needs(slug, name) {
  const { custom } = bySlug.get(slug).releases.find((r) => r.name === name) || {};
  return Object.entries(custom || {}).flatMap(([field, cell]) => {
    const on = ON[field.match(/^supported(\w+?)Versions?$/i)?.[1].toLowerCase()];
    const range = on && cell && supportRange(cell, newest(slug, name));
    return range ? [[on, range]] : [];
  });
}

const broken = (stack) =>
  Object.entries(stack).flatMap(([slug, name]) =>
    needs(slug, name)
      .filter(([on, range]) => stack[on] && !satisfies(newest(on, stack[on]), range))
      .map(([on, range]) => `${slug} ${name} needs ${on} ${range}, not ${stack[on]}`)
  );

const json = (data) => new Response(JSON.stringify(data));
async function records(url) {
  const { hostname, pathname } = new URL(url);
  if (hostname === "pypi.org") return json({ info: {} });
  if (hostname === "registry.npmjs.org") return json({});
  if (pathname.endsWith("/products/")) return json({ result: products });
  if (pathname.endsWith("/purl/")) return json({ result: [] });
  return json({ result: bySlug.get(pathname.split("/").at(-2)) });
}

const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (list) => list[Math.floor(random() * list.length)];

const usersOf = {};
for (const p of products) for (const r of p.releases) for (const [on] of needs(p.name, r.name)) (usersOf[on] ??= new Set()).add(p.name);

function randomStack() {
  const base = pick(["php", "php", "python", "kubernetes"]);
  const names = new Set([base, ...Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick([...usersOf[base]]))]);
  if (base === "php" && random() < 0.5) names.add("laravel");
  return Object.fromEntries([...names].map((n) => [n, pick(bySlug.get(n).releases.slice(0, 7)).name]));
}

/** Every order the advice allows. */
const orders = (moves) =>
  moves.length
    ? moves
        .filter((m) => !moves.some((other) => m.after.includes(other.label)))
        .flatMap((m) => orders(moves.filter((x) => x !== m)).map((rest) => [m, ...rest]))
    : [[]];

const count = { stacks: 0, moves: 0, waiting: 0, stuck: 0, steps: 0, broke: 0, circular: 0 };
const examples = [];
while (count.stacks < wanted) {
  const start = randomStack();
  if (broken(start).length) continue; // follow the advice only from stacks that work today
  count.stacks++;
  const found = await checkStack(Object.entries(start).map(([name, version]) => ({ name, version })), { fetch: records, today });
  if (found.failed.length || found.unknown.length) throw new Error(`not checked: ${JSON.stringify([found.failed, found.unknown])}`);
  const items = [...found.now, ...found.soon].map((i) => ({ after: [], ...i }));
  const slugOf = Object.fromEntries(Object.keys(start).map((slug) => [bySlug.get(slug).label, slug]));
  count.stuck += items.filter((i) => i.do.startsWith("Plan a way off")).length;
  const all = items.filter((i) => i.do.startsWith("Move "));
  const moves = all.filter((i) => !(i.after.length && i.why.some((w) => w.includes("has to wait for a later"))));
  count.moves += moves.length;
  count.waiting += all.length - moves.length;
  const plans = orders(moves);
  if (moves.length && !plans.length) count.circular++;
  for (const plan of plans) {
    const stack = { ...start };
    let before = 0;
    for (const move of plan) {
      stack[slugOf[move.label]] = move.do.split(" to ").at(-1);
      const now = broken(stack);
      count.steps++;
      if (now.length > before) {
        count.broke++;
        if (examples.length < 3) examples.push(`${JSON.stringify(start)}\n    ${move.do}: ${now.join("; ")}`);
      }
      before = now.length;
    }
  }
}

console.log(`${count.stacks} stacks that work today: ${count.moves} moves advised, ${count.waiting} told to wait, ${count.stuck} with no version that fits.`);
console.log(`${count.steps} steps followed, over every order allowed: ${count.broke} broke a pair that worked, ${count.circular} stacks went in a circle.`);
for (const e of examples) console.log(`  ${e}`);
if (count.broke || count.circular) process.exitCode = 1;
