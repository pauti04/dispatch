// Version numbers and the ranges people write for them, across npm, Composer, PyPI and prose.

export function compareVersions(a, b) {
  const split = (v) => {
    const [main, pre] = String(v).split(/-(.*)/s);
    return { parts: main.split(".").map((n) => parseInt(n, 10) || 0), pre };
  };
  const x = split(a);
  const y = split(b);
  for (let i = 0; i < Math.max(x.parts.length, y.parts.length); i++) {
    const diff = (x.parts[i] || 0) - (y.parts[i] || 0);
    if (diff) return diff;
  }
  return Boolean(y.pre) - Boolean(x.pre);
}

const COMPARATOR = /^(\^|~=|~|>=|<=|>|<|!=|={1,3})?v?(\d+(?:\.\d+)*)((?:\.[x*])*)(-[\w.-]+)?$/i;

/** One comparator, such as "^8.2" or "<=8.5", as a test. "8.5" on its own covers all of 8.5. */
function comparator(text) {
  const [, sign = "", number, wild, pre = ""] = text.match(COMPARATOR) || [];
  if (!number) return () => true;
  const parts = number.split(".").map(Number);
  const last = parts.length - 1;
  const above = (i) => [...parts.slice(0, i), parts[i] + 1].join(".");
  const least = (v) => compareVersions(v, number + pre) >= 0;
  const below = (limit) => (v) => compareVersions(v, limit) < 0;
  const covers = parts.length < 3 || wild ? (v) => least(v) && below(above(last))(v) : (v) => compareVersions(v, number + pre) === 0;
  if (sign === "^") return (v) => least(v) && below(above(Math.max(0, parts.findIndex((n, i) => n || i === last))))(v);
  if (sign === "~") return (v) => least(v) && below(above(Math.min(1, last)))(v);
  if (sign === "~=") return (v) => least(v) && below(above(Math.max(0, last - 1)))(v);
  if (sign === ">=") return least;
  if (sign === "<") return below(number + pre);
  if (sign === ">") return (v) => least(v) && !covers(v);
  if (sign === "<=") return (v) => !least(v) || covers(v);
  if (sign === "!=") return (v) => !covers(v);
  return covers;
}

/** Whether a version fits a range. A part of the range we can't read never counts against it. */
export const satisfies = (version, range) =>
  String(range).split(/\|\|?/).some((option) =>
    option
      .replace(/(\S+)\s+-\s+(\S+)/g, ">=$1 <=$2")
      .replace(/([<>=~^!])\s+/g, "$1")
      .split(/[\s,]+/)
      .filter(Boolean)
      .every((part) => comparator(part)(version))
  );

/** Reads a support table's cell ("8.2 - 8.5", "8.3+", "17, 21 or 25") as a range, or null if it says something else. */
export function supportRange(text, version) {
  const late = String(text).match(/-\s*([\d.]+)\s*\(added in ([\d.]+)\)/);
  let cell = String(text);
  if (late) cell = cell.replace(late[0], compareVersions(version, late[2]) < 0 ? `- <${late[1]}` : `- ${late[1]}`);
  if (/^\s*[<>]/.test(cell)) return /^[<>=\d.,\s]+$/.test(cell) ? cell.trim() : null;
  const options = cell.split(/,|\bor\b/).map((part) => {
    const [, from, sign, to] = part.trim().match(/^v?(\d[\d.]*(?:\.x)?)(?:\s*(-|\+)\s*(<?\d[\d.]*)?)?$/) || [];
    if (!from || (sign === "-" && !to)) return null;
    if (sign === "+") return `>=${from}`;
    if (!to) return from;
    return to.startsWith("<") ? `>=${from} ${to}` : `>=${from} <=${to}`;
  });
  return options.includes(null) ? null : options.join(" || ");
}
