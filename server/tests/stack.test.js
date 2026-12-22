import { describe, expect, it } from "vitest";
import { checkStack, formatStack, parseStack } from "../../client/src/lib/stack.js";
import { compareVersions, satisfies, supportRange } from "../../client/src/lib/versions.js";

const today = "2026-12-21";
const line = (name, eolFrom, latest, extra = {}) => ({ name, eolFrom, isEol: eolFrom < today, isMaintained: eolFrom >= today, isLts: false, latest: { name: latest, date: "2026-12-15", link: `https://notes.test/${latest}` }, ...extra });
const product = (name, label, identifiers, releases, aliases = []) => ({ name, label, aliases, identifiers: identifiers.map((id) => ({ type: "purl", id })), links: { html: `https://endoflife.date/${name}` }, releases });
const PRODUCTS = [
  product("nextjs", "Next.js", ["pkg:npm/next"], [line("16", "2027-10-22", "16.5.3"), line("15", "2027-01-31", "15.5.31")]),
  product("angular", "Angular", ["pkg:npm/%40angular/core"], [line("21", "2027-11-01", "21.3.1"), line("17", "2025-05-15", "17.3.12")]),
  product("postgresql", "PostgreSQL", [], [line("19", "2031-11-19", "19.0"), line("15", "2027-11-11", "15.20")], ["postgres"]),
  product("php", "PHP", [], [line("8.6", "2030-12-31", "8.6.1"), line("8.5", "2029-12-31", "8.5.14"), line("8.3", "2027-12-31", "8.3.38"), line("8.2", "2026-12-31", "8.2.37"), line("8.1", "2025-12-31", "8.1.34")]),
  product("laravel", "Laravel", ["pkg:composer/laravel/framework"], [
    line("13", "2028-03-17", "13.48.0", { custom: { supportedPhpVersions: "8.3 - 8.6" } }),
    line("12", "2027-02-24", "12.77.0", { custom: { supportedPhpVersions: "8.2 - 8.5" } }),
    line("10", "2025-02-04", "10.50.0", { custom: { supportedPhpVersions: "8.1 - 8.3" } }),
  ]),
  product("livewire", "Livewire", ["pkg:composer/livewire/livewire"], [
    line("4", "2028-01-01", "4.2.0", { custom: { supportedPhpVersions: "8.1 - 8.6", supportedLaravelVersions: "10 - 13" } }),
    line("2", "2023-08-20", "2.12.8", { custom: { supportedPhpVersions: "7.2.5 - 8.2", supportedLaravelVersions: "7 - 10" } }),
  ]),
  product("magento", "Magento", [], [line("2.4.6", "2028-01-01", "2.4.6", { custom: { supportedPhpVersions: "8.1, 8.2" } })]),
  product("nodejs", "Node.js", ["pkg:docker/library/node"], [line("27", "2028-06-01", "27.0.0"), line("26", "2029-04-30", "26.15.1", { isLts: true }), line("22", "2027-04-30", "22.24.0", { isLts: true })], ["node"]),
];
const PACKAGIST = { "laravel/framework": { abandoned: false }, "laravel/airlock": { abandoned: "laravel/sanctum" } };
const vuln = (id, severity, name, ...ranges) => ({
  id,
  database_specific: { severity },
  affected: ranges.map(([introduced, end]) => ({ package: { name }, ranges: [{ type: "SEMVER", events: [{ introduced }, end] }] })),
});
const fixed = (v) => ({ fixed: v });

/** Public records with these security issues, by "name@version". Every version is published unless listed. */
function records({ issues = {}, unpublished = [], retired = {}, asks = {}, down = [] } = {}) {
  return async (url, init) => {
    const { hostname, pathname } = new URL(url);
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
    if (down.includes(hostname)) return json({}, 503);
    if (hostname === "api.osv.dev") {
      const { package: pkg, version } = JSON.parse(init.body);
      return json({ vulns: issues[`${pkg.name}@${version}`] || [] });
    }
    if (hostname === "packagist.org") return json({ packages: PACKAGIST });
    if (hostname === "registry.npmjs.org") {
      const key = decodeURIComponent(pathname.slice(1)).replace(/\/([^/]+)$/, "@$1");
      return unpublished.includes(key) ? json("not found", 404) : json({ deprecated: retired[key], ...asks[key] });
    }
    if (pathname.endsWith("/products/")) return json({ result: PRODUCTS });
    if (pathname.endsWith("/purl/")) return json({ result: PRODUCTS.flatMap((p) => p.identifiers.map(({ id }) => ({ identifier: id, product: { name: p.name } }))) });
    return json({ result: PRODUCTS.find((p) => pathname.includes(`/${p.name}/`)) });
  };
}
const check = (text, options) => checkStack(parseStack(text).tools, { fetch: records(options), today });

describe("parseStack()", () => {
  it("reads lists the way people write them", () => {
    const { tools, skipped } = parseStack("- Node.js 22\npostgres: 15.3\n@angular/core@17.0.1\nDjango==4.2.1\nUbuntu 22.04 LTS  # build box\nruby on rails 7.1\nsomething");
    expect(tools.map((t) => [t.name, t.version])).toEqual([["Node.js", "22"], ["postgres", "15.3"], ["@angular/core", "17.0.1"], ["Django", "4.2.1"], ["Ubuntu", "22.04"], ["ruby on rails", "7.1"]]);
    expect(tools[3].ecosystem).toBe("PyPI");
    expect(skipped).toEqual(["something"]);
  });

  it("reads a package.json and leaves out what isn't public", () => {
    const { tools, skipped } = parseStack(JSON.stringify({ engines: { node: ">=22" }, dependencies: { next: "^15.2.0", mine: "workspace:*" }, devDependencies: { vite: "~8.1.0" } }));
    expect(tools.map((t) => `${t.name} ${t.version}`)).toEqual(["nodejs 22", "next 15.2.0", "vite 8.1.0"]);
    expect(skipped).toEqual(["mine"]);
  });

  it("takes installed versions from a lockfile", () => {
    const lock = { lockfileVersion: 3, packages: { "": { dependencies: { next: "^15.2.0" } }, "node_modules/next": { version: "15.5.31" }, "node_modules/deep": { version: "1.0.0" } } };
    expect(parseStack(JSON.stringify(lock)).tools).toEqual([{ name: "next", version: "15.5.31", ecosystem: "npm" }]);
  });

  it("reads the files PHP projects use", () => {
    const { tools, skipped, isRange } = parseStack(JSON.stringify({ require: { php: "^8.2", "ext-json": "*", "laravel/framework": "^12.0", "acme/own": "dev-main" }, "require-dev": { "pestphp/pest": "^3.8" } }));
    expect(tools).toEqual([{ name: "php", version: "8.2" }, { name: "laravel/framework", version: "12.0.0", ecosystem: "Packagist" }, { name: "pestphp/pest", version: "3.8.0", ecosystem: "Packagist" }]);
    expect(skipped).toEqual(["acme/own"]);
    expect(isRange).toBe(true);
    const lock = parseStack(JSON.stringify({ packages: [{ name: "laravel/framework", version: "v12.74.0" }], "packages-dev": [], platform: { php: "^8.2" } }));
    expect(lock.tools).toEqual([{ name: "php", version: "8.2" }, { name: "laravel/framework", version: "12.74.0", ecosystem: "Packagist" }]);
    expect(parseStack(formatStack(tools)).tools).toEqual(tools.map((t) => (t.ecosystem ? t : { ...t, hint: "npm" })));
  });

  it("survives a round trip through a shared link", () => {
    const { tools } = parseStack(JSON.stringify({ engines: { node: "22" }, dependencies: { redis: "4.6.0", "@angular/core": "17.0.1" } }));
    expect(parseStack(formatStack(tools)).tools.map((t) => [t.name, t.version, t.ecosystem])).toEqual([["nodejs", "22", undefined], ["redis", "4.6.0", "npm"], ["@angular/core", "17.0.1", "npm"]]);
  });
});

describe("satisfies()", () => {
  it("reads the ranges npm, Composer and PyPI use", () => {
    const fits = (range) => ["8.2.0", "8.3.5", "9.0.0"].filter((v) => satisfies(v, range));
    expect(fits("^8.2")).toEqual(["8.2.0", "8.3.5"]);
    expect(fits("~8.2.0")).toEqual(["8.2.0"]);
    expect(fits(">= 8.3")).toEqual(["8.3.5", "9.0.0"]);
    expect(fits(">=8.2,<8.3 || ^9")).toEqual(["8.2.0", "9.0.0"]);
    expect(fits("8.2 - 8.3")).toEqual(["8.2.0", "8.3.5"]);
    expect(fits("8.x")).toEqual(["8.2.0", "8.3.5"]);
    expect(fits(">8.2, !=9.0")).toEqual(["8.3.5"]);
    expect(satisfies("0.3.0", "^0.2.1")).toBe(false);
    expect(satisfies("1.0.0", "whatever")).toBe(true);
  });
});

describe("supportRange()", () => {
  it("reads the cells of a support table, and gives up on prose", () => {
    expect(["8.2-8.5", "8.3+", "17, 21 or 25", ">=7.2.5, <8.7", "v18+"].map((cell) => supportRange(cell, "1"))).toEqual([">=8.2 <=8.5", ">=8.3", "17 || 21 || 25", ">=7.2.5, <8.7", ">=18"]);
    expect(["N/A", "7.1+ (not 8)", ""].map((cell) => supportRange(cell, "1"))).toEqual([null, null, null]);
  });

  it("knows support that came with a later patch", () => {
    const cell = "3.10 - 3.14 (added in 5.2.8)";
    expect(["5.2.3", "5.2.9"].map((v) => satisfies("3.14.1", supportRange(cell, v)))).toEqual([false, true]);
  });
});

describe("compareVersions()", () => {
  it("compares by number, with pre-releases first", () => {
    expect(["1.10.0", "1.9.0", "1.10.0-rc.1", "1.2"].sort(compareVersions)).toEqual(["1.2", "1.9.0", "1.10.0-rc.1", "1.10.0"]);
  });
});

describe("checkStack()", () => {
  it("turns many records for one tool into one instruction", async () => {
    const issues = { "next@15.2.0": [vuln("A", "CRITICAL", "next", ["15.0.0", fixed("15.2.3")], ["16.0.0", fixed("16.0.2")]), vuln("B", "HIGH", "next", ["0", fixed("15.5.28")]), vuln("C", "LOW", "next", ["15.0.0", fixed("15.2.2")])] };
    const { now, soon } = await check("next@15.2.0", { issues });
    expect(soon).toEqual([]);
    expect(now).toHaveLength(1);
    expect(now[0].do).toBe("Upgrade Next.js 15.2.0 to 15.5.31");
    expect(now[0].why).toEqual(["3 known security issues affect it, 1 rated critical and 1 rated high.", "15.5.31 has no known issues.", "Support for 15 ends January 31, 2027. Plan the move to 16 next."]);
  });

  it("counts a problem filed under two ids once", async () => {
    const again = { ...vuln("PYSEC-1", undefined, "next", ["0", fixed("15.5.28")]), aliases: ["A"], database_specific: undefined };
    const { now } = await check("next@15.2.0", { issues: { "next@15.2.0": [again, vuln("A", "HIGH", "next", ["0", fixed("15.5.28")])] } });
    expect(now[0].why[0]).toBe("1 known security issue affects it, rated high.");
  });

  it("never recommends a version with a known hole that has a fix", async () => {
    const issues = { "vite@5.4.8": [vuln("A", "HIGH", "vite", ["0", fixed("6.4.2")])], "vite@6.4.2": [vuln("B", "HIGH", "vite", ["6.0.0", fixed("6.4.6")])] };
    const { now } = await check("vite@5.4.8", { issues });
    expect(now[0].do).toBe("Upgrade vite 5.4.8 to 6.4.6");
    expect(now[0].why).toContain("It's a major version, so read the upgrade notes first.");
  });

  it("finds the fix in a later line when this one won't get it", async () => {
    const issues = { "@angular/core@17.0.1": [vuln("A", "HIGH", "@angular/core", ["0", { last_affected: "18.2.14" }], ["19.0.0", fixed("19.2.16")])] };
    expect((await check("@angular/core@17.0.1", { issues })).now[0].do).toBe("Upgrade Angular 17.0.1 to 19.2.16");
  });

  it("dates the move when support is ending, preferring a long-term release", async () => {
    const { soon } = await check("node 22");
    expect(soon[0]).toMatchObject({ do: "Move Node.js 22 to 26", by: "2027-04-30" });
    expect(soon[0].why.at(-1)).toBe("We can't check this one for security issues.");
  });

  it("treats a deadline within a month as due now", async () => {
    const { tools } = parseStack("node 22");
    const { now } = await checkStack(tools, { fetch: records(), today: "2027-04-10" });
    expect(now[0]).toMatchObject({ do: "Move Node.js 22 to 26", by: "2027-04-30" });
  });

  it("points out missed patches where security can't be checked", async () => {
    expect((await check("postgres 15.3")).soon[0].do).toBe("Update PostgreSQL 15.3 to 15.20");
  });

  it("has nothing to say about a healthy stack", async () => {
    const { now, soon, fine } = await check("next@16.5.3\npostgres 19.0");
    expect([now, soon]).toEqual([[], []]);
    expect(fine.map((f) => f.why[0])).toEqual(["Supported until October 22, 2027.", "Supported until November 19, 2031."]);
  });

  it("never calls something clean that it didn't check", async () => {
    const typo = await check("nxet@15.2.0\nmystery 3", { unpublished: ["nxet@15.2.0"] });
    expect(typo.fine).toEqual([]);
    expect(typo.unknown.map((u) => u.name)).toEqual(["mystery", "nxet"]);
    const outage = await check("next@15.2.0", { down: ["api.osv.dev"] });
    expect(outage.fine).toEqual([]);
    expect(outage.failed[0].name).toBe("next");
  });

  it("passes on a maintainer's retirement notice", async () => {
    const { soon } = await check("request@2.88.2", { retired: { "request@2.88.2": "request has been deprecated" } });
    expect(soon[0].do).toBe("Replace request 2.88.2");
    expect(soon[0].why.join(" ")).toContain("“request has been deprecated”");
    const php = await check(JSON.stringify({ require: { "laravel/airlock": "^1.0", "acme/secret": "^1.0" } }));
    expect(php.soon[0].why).toContain("Its maintainers have abandoned it and suggest laravel/sanctum.");
    expect(php.unknown[0].name).toBe("acme/secret");
  });
});

describe("what goes first", () => {
  const steps = (r) => [...r.now, ...r.soon].map((i) => i.do);

  it("stops at the newest version everything supports", async () => {
    const r = await check("php 8.2\nlaravel 12");
    expect(steps(r)).toEqual(["Move PHP 8.2 to 8.5", "Move Laravel 12 to 13"]);
    expect(r.now[0].why.join(" ")).toContain("Laravel 12 supports PHP 8.2 - 8.5, so 8.6 has to wait.");
    expect(r.soon[0].after).toEqual(["PHP"]);
    expect(r.compared).toEqual([{ label: "PHP", users: ["Laravel"] }]);
  });

  it("orders a chain of three", async () => {
    const r = await check("laravel 10\nphp 8.1\nlivewire 2");
    expect(steps(r)).toEqual(["Move Livewire 2 to 4", "Move PHP 8.1 to 8.3", "Move Laravel 10 to 13"]);
    expect(r.now.map((i) => i.after)).toEqual([[], ["Livewire"], ["Livewire", "PHP"]]);
  });

  it("names the tool in the way when no version fits", async () => {
    const r = await check("php 8.2\nmagento 2.4.6");
    expect(steps(r)).toEqual(["Plan a way off Magento 2.4.6", "Plan a way off PHP 8.2"]);
  });

  it("reads what npm packages ask for, and asks for a move nothing else would", async () => {
    const asks = { "next@16.5.3": { engines: { node: ">=27" } } };
    const r = await check("node 26\nnext@16.5.3", { asks });
    expect(steps(r)).toEqual(["Move Node.js 26 to 27"]);
    expect(r.soon[0].why.join(" ")).toContain("Next.js 16 needs Node.js >=27.");
    expect(steps(await check("node 27\nnext@16.5.3", { asks }))).toEqual([]);
  });

  it("never suggests going back to an older long-term release", async () => {
    const r = await check("node 27");
    expect(steps(r)).toEqual([]);
  });
});
