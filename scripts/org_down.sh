#!/usr/bin/env bash
# Stop the local boundary and tunnel that `make org-up` started. Keeps the signing key,
# so a later `make org-up` mints tokens the same boundary will accept.
set -u
STATE="$(cd "$(dirname "$0")/.." && pwd)/.trustgate"
for name in tunnel boundary; do
  pidfile="$STATE/$name.pid"
  if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    kill "$(cat "$pidfile")" && echo "stopped $name (pid $(cat "$pidfile"))"
  else
    echo "$name not running"
  fi
  rm -f "$pidfile"
done
rm -f "$STATE/tunnel.url"
echo "The org still points at the old tunnel URL; the next 'make org-up' updates it."
