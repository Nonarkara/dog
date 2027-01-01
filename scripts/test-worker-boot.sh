#!/usr/bin/env bash
# Boot the real Worker in workerd and probe it. Catches entrypoint export
# errors (non-handler exports fail startup) that tsc and Node tests cannot
# see, plus header coverage on documents, assets and APIs.
set -euo pipefail
PORT="${DOG_WORKER_PORT:-8799}"
LOG="${DOG_WORKER_LOG:-/tmp/dog-worker-boot.log}"
# wrangler dev needs the built assets; CI builds first, local runs may not have.
[ -f dist/index.html ] || npm run build > /tmp/dog-worker-boot-build.log 2>&1
npx wrangler dev --port "$PORT" > "$LOG" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  curl -sf "http://localhost:$PORT/api/health" > /dev/null 2>&1 && break
  sleep 1
done
curl -sf "http://localhost:$PORT/api/health" | grep -q '"status":"ok"' || { echo "worker-boot: health failed"; tail -20 "$LOG"; exit 1; }
curl -sI "http://localhost:$PORT/api/health" | grep -qi '^Strict-Transport-Security:' || { echo "worker-boot: health missing HSTS"; exit 1; }
curl -sI "http://localhost:$PORT/" | grep -qi '^Content-Security-Policy:' || { echo "worker-boot: document missing enforcing CSP (run_worker_first?)"; exit 1; }
curl -sI "http://localhost:$PORT/" | grep -qi '^X-Content-Type-Options: nosniff' || { echo "worker-boot: document missing nosniff"; exit 1; }
curl -sf "http://localhost:$PORT/version.json" | grep -q '"commit"' || { echo "worker-boot: /version.json missing commit"; exit 1; }
curl -sf "http://localhost:$PORT/api/health" > /dev/null
echo "worker-boot: PASS (workerd starts, health+document headers present)"
