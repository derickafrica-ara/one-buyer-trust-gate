#!/usr/bin/env bash
# One look at everything the panel needs, in the order the demo uses it. Changes nothing.
# Each line says PASS or FAIL; each FAIL names the one command that fixes it.
#
#   make panel-check                 # Trust Gate boundary, tunnel, token, org login, org checks, Jack
#   QUICK=1 make panel-check         # skip the org checks (no agent calls, about 3 s)
#
# Settings (environment): ORG=trustgate PORT=8000 JACK_PORT=8010
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
STATE="$ROOT/.trustgate"
ORG="${ORG:-trustgate}"
PORT="${PORT:-8000}"
JACK_PORT="${JACK_PORT:-8010}"
FAILS=0

head_() { printf '\n\033[1m%s\033[0m\n' "$1"; }
pass()  { printf '  \033[32mPASS\033[0m  %s\n' "$1"; }
fail()  { printf '  \033[31mFAIL\033[0m  %s\n        fix: %s\n' "$1" "$2"; FAILS=$((FAILS+1)); }
note()  { printf '  \033[33mNOTE\033[0m  %s\n' "$1"; }
http()  { curl -s -m "${2:-5}" -o /dev/null -w '%{http_code}' "$1" 2>/dev/null; }

# ---------------------------------------------------------------------------
head_ "1. Trust Gate on this Mac (console + boundary, localhost:$PORT)"
CODE="$(http "http://127.0.0.1:$PORT/healthz")"
PID=""; [ -f "$STATE/boundary.pid" ] && PID="$(cat "$STATE/boundary.pid")"
HOLDER="$(lsof -ti tcp:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1 || true)"
if [ "$CODE" != "200" ]; then
  fail "nothing answers on localhost:$PORT" "make boundary-restart   (if that says to run org-up: SKIP_AGENT=1 make org-up)"
elif [ -n "$HOLDER" ] && [ "$HOLDER" != "$PID" ]; then
  fail "port $PORT is held by pid $HOLDER, not the boundary (often an old 'make demo' with no signing key)" \
       "kill $HOLDER && make boundary-restart"
else
  pass "boundary answers on localhost:$PORT (pid $PID); the console is http://localhost:$PORT"
fi

# ---------------------------------------------------------------------------
head_ "2. Public tunnel (how Salesforce reaches the boundary)"
URL="$(cat "$STATE/tunnel.url" 2>/dev/null || true)"
if ! pgrep cloudflared >/dev/null 2>&1; then
  fail "cloudflared is not running" "SKIP_AGENT=1 make org-up   (new tunnel; it updates the Named Credential URL)"
elif [ -z "$URL" ]; then
  fail "no tunnel URL in .trustgate/tunnel.url" "SKIP_AGENT=1 make org-up"
else
  TCODE="$(http "$URL/healthz" 10)"
  [ "$TCODE" = "200" ] && pass "tunnel answers: $URL" \
    || fail "tunnel $URL returned $TCODE" "SKIP_AGENT=1 make org-up"
fi
if [ -f "$STATE/token.expires" ]; then
  LEFT="$(python3 -c 'import sys,time; print(int((int(open(sys.argv[1]).read().strip())-time.time())//3600))' "$STATE/token.expires" 2>/dev/null || echo "")"
  if [ -n "$LEFT" ] && [ "$LEFT" -ge 24 ]; then pass "boundary token valid for about $((LEFT/24)) more days"
  elif [ -n "$LEFT" ]; then fail "boundary token expires in $LEFT hours" "SKIP_AGENT=1 make org-up   (mints a fresh 7-day token)"
  fi
else
  note "token expiry not recorded (it is written by org-up from now on); the org check below proves it still works"
fi

# ---------------------------------------------------------------------------
head_ "3. Salesforce org (alias $ORG)"
if [ -n "${QUICK:-}" ]; then
  note "QUICK=1: org checks skipped"
elif ! sf org display --target-org "$ORG" --json >/dev/null 2>&1; then
  fail "not logged in to '$ORG'" "sf org login web --alias $ORG   (sign in as the admin, not the Einstein agent user)"
else
  pass "logged in to '$ORG'"
  C1="$(sf apex run --target-org "$ORG" --file scripts/org/check_boundary.apex 2>&1 | grep -Eo 'CHECK1 mode=[A-Z_]+' | head -1)"
  [ "$C1" = "CHECK1 mode=PERSONALIZED" ] && pass "Platts SDR path: org -> tunnel -> boundary ($C1)" \
    || fail "Platts SDR path: ${C1:-no CHECK1 line}" "make boundary-diag   (it names the broken hop)"
  echo "        running the Buyer 360 checks (two live agent calls, about 20 s)..."
  B="$(sf apex run --target-org "$ORG" --file scripts/org/check_buyer360.apex 2>&1 | grep -E 'B360 (identity|gate ok|hops|agent|sales agent)')"
  line() { printf '%s\n' "$B" | grep -E "$1" | head -1 | sed 's/.*B360 /B360 /'; }
  L="$(line 'B360 identity')"
  printf '%s' "$L" | grep -q 'ok=true' && pass "Buyer 360 identity: Data 360 unified profile found" \
    || fail "Buyer 360 identity: ${L:-no line}" "see docs/BUYER_360.md, 'If a check fails'"
  L="$(line 'B360 gate ok')"
  printf '%s' "$L" | grep -q 'mode=PERSONALIZED' && printf '%s' "$L" | grep -q 'leaked=0 ' \
    && pass "Buyer 360 Trust Gate: PERSONALIZED, 0 held-back values leaked" \
    || fail "Buyer 360 Trust Gate: ${L:-no line}" "make boundary-diag"
  L="$(line 'B360 hops')"
  printf '%s' "$L" | grep -q 'hops=0' || [ -z "$L" ] \
    && fail "Buyer 360 MDM/Snowflake hops: ${L:-no line}" "make boundary-restart" \
    || pass "Buyer 360 MDM and Snowflake hops answer"
  L="$(line 'B360 agent ok')"
  printf '%s' "$L" | grep -q 'ok=true' && pass "Buyer-facing agent (Platts SDR) replies: $(printf '%s' "$L" | grep -Eo 'ms=[0-9]+')" \
    || fail "Buyer-facing agent: $(printf '%s' "$L" | cut -c1-160)" "the page still works; use Agentforce Builder Preview for this beat"
  L="$(line 'B360 sales agent ok')"
  printf '%s' "$L" | grep -q 'ok=true' && pass "Agentforce Sales Agent replies: $(printf '%s' "$L" | grep -Eo 'ms=[0-9]+')" \
    || fail "Sales agent: $(printf '%s' "$L" | cut -c1-160)" "make org-sales-agent   (or Setup > Agentforce Agents > Buyer 360 Sales Agent > Activate)"
fi

# ---------------------------------------------------------------------------
head_ "4. Jack (changed-constraint round, localhost:$JACK_PORT)"
JS="$(curl -s -m 5 "http://127.0.0.1:$JACK_PORT/api/status" 2>/dev/null || true)"
if [ -z "$JS" ]; then
  fail "Jack is not running" "in its own Terminal window: cd ~/jack-architecture-advisor && make run   (keep that window open)"
else
  MODES="$(printf '%s' "$JS" | python3 -c 'import json,sys
d=json.load(sys.stdin); a=d.get("available",{}); order=["org","cli","apex","direct","offline"]
dflt=d.get("default","org"); rest=order[order.index(dflt):] if dflt in order else order
first=next((m for m in rest if a.get(m)), "none")
print(first + " path (ready: " + ", ".join(m for m in order if a.get(m)) + ")")' 2>/dev/null || echo "unknown path")"
  pass "Jack answers on localhost:$JACK_PORT, $MODES"
fi

# ---------------------------------------------------------------------------
echo
if [ "$FAILS" -eq 0 ]; then
  printf '\033[32mAll green. Ready for the panel.\033[0m Keep caffeinate running so the Mac never sleeps.\n'
else
  printf '\033[31m%s check(s) failed.\033[0m Run the fix shown, then make panel-check again.\n' "$FAILS"
  exit 1
fi
