import { Link } from "react-router-dom";
import NavDrawer from "./NavDrawer.jsx";
import { formatDay, localToday } from "../lib/dates.js";

const EPOCH = Date.parse("2026-01-01T00:00:00Z");

function readStreak() {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem("dispatch.streak.v1") || "null");
  } catch {
    return null;
  }
}

function editionNumber(day) {
  const days = Math.floor((Date.parse(`${day}T00:00:00Z`) - EPOCH) / 86_400_000);
  return String(days);
}

/** `date` (YYYY-MM-DD) is the day of the edition on the page; without one, the masthead shows today. */
export default function Masthead({ subscript, leftLine, date }) {
  const streak = readStreak();
  const day = date || localToday();
  return (
    <header className="relative">
      <NavDrawer />
      <div className="masthead-inner max-w-6xl mx-auto px-6 pt-5">
        <p className="ear">“The wire, edited.”</p>
        <h1 className="masthead-title">Dispatch</h1>
        <div className="folio">
          <span>
            Vol. I, No. {editionNumber(day)}
          </span>
          <span>{formatDay(day)}</span>
          {streak?.streak > 1 ? (
            <Link to="/streak" className="underline" title="See your reading streak">
              Day {streak.streak} of your streak
            </Link>
          ) : (
            <span className={leftLine ? "" : "folio-default"}>{leftLine || "Weekday edition"}</span>
          )}
        </div>
        <p className="masthead-subline">{subscript}</p>
      </div>
    </header>
  );
}
