import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { pool } from "./db.js";

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "migrations");

/** Applies pending migrations in order, each in its own transaction. Returns the names applied. */
export async function migrate({ log = console.log } = {}) {
  if (!pool) throw new Error("DATABASE_URL missing");
  const client = await pool.connect();
  const applied = [];
  try {
    await client.query(`create table if not exists _migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )`);
    const { rows } = await client.query("select name from _migrations");
    const done = new Set(rows.map((r) => r.name));
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();

    for (const f of files) {
      if (done.has(f)) continue;
      const body = await readFile(join(MIGRATIONS_DIR, f), "utf8");
      try {
        await client.query("begin");
        await client.query(body);
        await client.query("insert into _migrations (name) values ($1)", [f]);
        await client.query("commit");
      } catch (err) {
        await client.query("rollback");
        throw new Error(`migration ${f} failed: ${err.message}`, { cause: err });
      }
      applied.push(f);
      log(`applied ${f}`);
    }
  } finally {
    client.release();
  }
  return applied;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrate()
    .then((applied) => console.log(applied.length ? "done." : "already up to date."))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool?.end());
}
