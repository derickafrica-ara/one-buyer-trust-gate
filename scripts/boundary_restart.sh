#!/usr/bin/env bash
# Restart only the local boundary (after a git pull), keeping the cloudflared tunnel and the
# signing key. The tunnel URL does not change, so the org's Named Credential is untouched.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE="$ROOT/.trustgate"
PORT="${PORT:-8000}"
[ -f "$STATE/local.env" ] || { echo "No .trustgate/local.env: run 'make org-up' once first."; exit 1; }
set -a; . "$STATE/local.env"; set +a
if [ -f "$STATE/boundary.pid" ] && kill -0 "$(cat "$STATE/boundary.pid")" 2>/dev/null; then
  kill "$(cat "$STATE/boundary.pid")"; sleep 1
fi
HOLDER="$(lsof -ti tcp:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1 || true)"
if [ -n "$HOLDER" ]; then
  echo "Port $PORT is held by another process (pid $HOLDER, often an old 'make demo' without the signing key)."
  echo "Stop it (Ctrl+C in its Terminal, or: kill $HOLDER), then run make boundary-restart again."; exit 1
fi
nohup "$ROOT/.venv/bin/uvicorn" trustgate.server:app --port "$PORT" > "$STATE/boundary.log" 2>&1 &
echo $! > "$STATE/boundary.pid"
for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz" && break; sleep 1; done
kill -0 "$(cat "$STATE/boundary.pid")" 2>/dev/null && curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz" && echo "boundary restarted (pid $(cat "$STATE/boundary.pid")); tunnel unchanged" \
  || { echo "boundary didn't start; see .trustgate/boundary.log"; exit 1; }
