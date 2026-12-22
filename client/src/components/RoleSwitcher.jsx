import { Link } from "react-router-dom";
import { roleLabel } from "../topics.js";

/** Links to the same edition written for another role. Renders nothing when there is only one. */
export default function RoleSwitcher({ roles = [], current, path }) {
  if (roles.length < 2) return null;
  return (
    <nav aria-label="Read this edition for another role" className="edition-roles">
      {roles.map((r) => (
        <Link key={r} to={`${path}?role=${r}`} aria-current={r === current ? "page" : undefined}>
          {roleLabel(r)}
        </Link>
      ))}
    </nav>
  );
}
