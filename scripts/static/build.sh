#!/usr/bin/env bash
# Static build of kuponmat.sk (Cloudflare Free plan, 2026-11). Runs in GitHub Actions (.github/workflows/static.yml),
# or locally on Kenny's machine with the same steps.
#
#   scripts/static/build.sh [full|quick] [--no-deploy]
#     full   export D1 -> run due imports locally -> push changed rows to D1 -> render -> freeze -> deploy
#     quick  export D1 -> render -> freeze -> deploy   (CSS/JS/template fixes: no feed fetch, no D1 writes)
#
# Env: CLOUDFLARE_API_TOKEN (or CLOUDFLARE_EMAIL + CLOUDFLARE_API_KEY), CLOUDFLARE_ACCOUNT_ID, network secrets for
# imports (see run-imports.ts), KSK_WORK (work dir, default .static-work), KSK_PORT (default 8795).
# Export excludes historic import warnings. D1 writes are capped by d1-diff.py.
set -euo pipefail
MODE=${1:-full}
DEPLOY=1
[[ " $* " == *" --no-deploy "* ]] && DEPLOY=0
cd "$(dirname "$0")/../.."
ROOT=$PWD
WORK=$(realpath -m "${KSK_WORK:-.static-work}")
PORT=${KSK_PORT:-8795}
OUT=$ROOT/dist-static
DB_NAME=kuponmat-sk-production
WR="pnpm exec wrangler"
t0=$(date +%s)
step() { echo "::group::$1 (+$(( $(date +%s) - t0 )) s)" 2>/dev/null; echo "== $1"; }
endstep() { echo "::endgroup::"; }

mkdir -p "$WORK"
rm -rf "$WORK/state"

step "build (env render)"
CLOUDFLARE_ENV=render pnpm exec astro build > "$WORK/build.log" 2>&1 || { tail -40 "$WORK/build.log"; exit 1; }
endstep

step "export production D1"
# Keep the schema, but leave historical import_errors rows in D1.
# Use the live table list so new catalog tables are included automatically.
$WR d1 export "$DB_NAME" --remote --no-data --output "$WORK/schema.sql" > /dev/null
TABLES=$(python3 - "$WORK/schema.sql" <<'PY'
import re, sqlite3, sys
from pathlib import Path
db = sqlite3.connect(":memory:")
db.executescript(Path(sys.argv[1]).read_text(encoding="utf-8"))
names = [n for n, in db.execute("SELECT name FROM sqlite_master WHERE type='table'")
         if not n.startswith(("sqlite_", "_cf_")) and n != "import_errors"]
# Fall back to the single, ordered dump if a future schema needs triggers.
if names and all(re.fullmatch(r"[a-zA-Z0-9_]+", n) for n in names) and not db.execute(
        "SELECT 1 FROM sqlite_master WHERE type='trigger' OR sql LIKE 'CREATE VIRTUAL%'").fetchone():
    print(" ".join(names))
PY
) || TABLES=""
if [[ -n "$TABLES" ]]; then
  args=()
  for t in $TABLES; do args+=(--table "$t"); done
  if $WR d1 export "$DB_NAME" --remote --no-schema "${args[@]}" --output "$WORK/data.sql" > /dev/null; then
    { cat "$WORK/schema.sql"; echo; cat "$WORK/data.sql"; } > "$WORK/prod.sql"
  else
    TABLES=""
  fi
  rm -f "$WORK/data.sql"
fi
if [[ -z "$TABLES" ]]; then
  $WR d1 export "$DB_NAME" --remote --output "$WORK/prod.sql" > /dev/null
fi
ls -la "$WORK/prod.sql"
endstep

step "load into local D1"
$WR d1 execute DB --local --persist-to "$WORK/state" -c dist/server/wrangler.json --command "SELECT 1" > /dev/null
SQLITE=$(ls "$WORK"/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | grep -v metadata | head -1)
python3 scripts/static/d1-load.py --file "$SQLITE" --dump "$WORK/prod.sql" --snapshot "$WORK/before.sqlite"
endstep

if [[ $MODE == full ]]; then
  step "imports (local copy)"
  pnpm exec tsx scripts/static/run-imports.ts --db "$SQLITE" || echo "::warning::every import source failed — rendering the exported data"
  endstep
  step "push changed rows to D1"
  set +e
  python3 scripts/static/d1-diff.py --before "$WORK/before.sqlite" --after "$SQLITE" --out "$WORK/diff.sql"
  rc=$?
  set -e
  if [[ $rc == 0 ]]; then
    if [[ $(wc -l < "$WORK/diff.sql") -gt 2 ]]; then
      $WR d1 execute "$DB_NAME" --remote --file "$WORK/diff.sql" -y > "$WORK/push.log" 2>&1 || { tail -20 "$WORK/push.log"; exit 1; }
      tail -3 "$WORK/push.log"
    fi
  else
    echo "::warning::D1 diff not pushed (rc $rc); the site is rendered from the local import anyway"
  fi
  endstep
fi

step "render + freeze"
$WR dev -c dist/server/wrangler.json --local --persist-to "$WORK/state" --port "$PORT" --ip 127.0.0.1 --show-interactive-dev-session=false > "$WORK/dev.log" 2>&1 &
DEV=$!
trap 'kill $DEV 2>/dev/null || true' EXIT
for i in $(seq 1 90); do
  curl -sf -o /dev/null "http://127.0.0.1:$PORT/robots.txt" && break
  sleep 1
  [[ $i == 90 ]] && { tail -30 "$WORK/dev.log"; exit 1; }
done
python3 -u scripts/static/freeze.py --base "http://127.0.0.1:$PORT" --client dist/client --db "$SQLITE" --out "$OUT" \
  --media-cache "$WORK/media-cache" --workers "${KSK_FREEZE_WORKERS:-6}"
kill $DEV 2>/dev/null || true
trap - EXIT
endstep

if [[ $DEPLOY == 1 ]]; then
  step "deploy assets-only Worker kuponmat-sk"
  $WR deploy -c wrangler.static.jsonc 2>&1 | grep -v -i -E 'token|key' | tail -8
  endstep
  step "smoke test"
  python3 scripts/static/smoke.py https://kuponmat.sk
  endstep
fi
echo "done in $(( $(date +%s) - t0 )) s"
