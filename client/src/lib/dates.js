const LONG_DAY = { weekday: "long", month: "long", day: "numeric", year: "numeric" };

// Edition dates are calendar days. Formatting them in local time shows the day before in the Americas.
export function formatDay(date, options = LONG_DAY) {
  const day = String(date).slice(0, 10);
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: "UTC" });
}

/** Today as YYYY-MM-DD on the reader's own calendar. */
export function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function editionDay(brief) {
  return brief.edition_date || brief.generated_at.slice(0, 10);
}
