#!/usr/bin/env bash
# Runs all of Dispatch on this machine: a database, the API, and the site at http://localhost:5173.
# Email is not sent; it lands in a local mailbox at http://localhost:5173/api/outbox.
#
#   GEMINI_API_KEY=... scripts/demo.sh       free key: https://aistudio.google.com/apikey
#   OPENAI_API_KEY=... scripts/demo.sh
#   KEY_FILE=path/to/.env scripts/demo.sh    reads either key from a file (default: server/.env)
#
# Needs Node 20+ and Postgres's initdb and pg_ctl. Data stays in .demo/; delete it to start over.
# Sign in as editor@dispatch.test to see the admin dashboard.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "demo: $*" >&2; exit 1; }
from_file() { sed -nE "s/^[[:space:]]*(export )?$1=[\"']?([^\"'[:space:]]+).*/\2/p" "$2" | head -1; }

KEY_FILE="${KEY_FILE:-server/.env}"
if [ -z "${GEMINI_API_KEY:-}${OPENAI_API_KEY:-}" ] && [ -f "$KEY_FILE" ]; then
  GEMINI_API_KEY="$(from_file GEMINI_API_KEY "$KEY_FILE")"
  OPENAI_API_KEY="$(from_file OPENAI_API_KEY "$KEY_FILE")"
fi
if [ -n "${GEMINI_API_KEY:-}" ]; then . scripts/use-gemini.sh; fi
[ -n "${OPENAI_API_KEY:-}" ] || fail "no API key. Set GEMINI_API_KEY or OPENAI_API_KEY, or point KEY_FILE at a file that has one."
export OPENAI_API_KEY

for dir in /opt/homebrew/bin /opt/homebrew/opt/postgresql@*/bin /usr/lib/postgresql/*/bin; do
  if [ -x "$dir/initdb" ]; then PATH="$PATH:$dir"; fi
done
command -v initdb > /dev/null || fail "Postgres is not installed (macOS: brew install postgresql@16)."
for port in 5173 5180 55433; do
  if (exec 3<> "/dev/tcp/127.0.0.1/$port") 2> /dev/null; then fail "port $port is already in use."; fi
done

mkdir -p .demo
[ -d server/node_modules ] || npm ci --prefix server --no-audit --no-fund
[ -d client/node_modules ] || npm ci --prefix client --no-audit --no-fund
[ -d .demo/pg ] || initdb -D .demo/pg -U dispatch -A trust > .demo/initdb.log
[ -f .demo/secret ] || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > .demo/secret

children=()
stop() {
  trap - EXIT INT TERM
  [ ${#children[@]} -eq 0 ] || kill "${children[@]}" 2> /dev/null || true
  pg_ctl -D .demo/pg stop -m fast > /dev/null 2>&1 || true
}
trap stop EXIT INT TERM
pg_ctl -D .demo/pg -l .demo/pg.log -w -o "-p 55433 -h 127.0.0.1 -k ''" start > /dev/null

export DATABASE_URL="postgresql://dispatch@127.0.0.1:55433/postgres"
export APP_URL="http://localhost:5173" PORT=5180 NODE_ENV=development
export MAIL_DIR="$PWD/.demo/mail" RESEND_API_KEY=""
export JWT_SECRET="$(cat .demo/secret)" CRON_SECRET="$(cat .demo/secret)"
export ADMIN_EMAILS="editor@dispatch.test"

npm run -s migrate --prefix server
(cd client && VITE_API_URL="" npx vite build --outDir ../.demo/site --emptyOutDir --logLevel warn)
cp .demo/site/editions/feed.xml .demo/site/feed.xml   # Vercel does this with a rewrite
(cd server && exec node server.js) & children+=($!)
for _ in $(seq 100); do curl -sf "http://localhost:$PORT/api/health" > /dev/null && break; sleep 0.1; done
(cd client && exec node node_modules/vite/bin/vite.js preview --outDir ../.demo/site --port 5173 --strictPort --logLevel warn) & children+=($!)

echo "Dispatch is running at http://localhost:5173 (${OPENAI_MODEL:-gpt-4o-mini}). Ctrl-C stops it."
wait
