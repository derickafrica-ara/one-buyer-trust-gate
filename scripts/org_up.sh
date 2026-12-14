#!/usr/bin/env bash
# One command from a fresh Developer Edition to a proven boundary callout.
#
#   sf org login web --alias trustgate      # log in as the org ADMIN (signup username)
#   make org-up                             # everything below
#   make org-down                           # stop the local boundary and tunnel
#
# What it does, in order (re-runnable; each step reuses what is already there):
#   1. preflight: sf, cloudflared, curl, the Python venv, admin login
#   2. a signing key, generated once and kept in .trustgate/local.env (gitignored)
#   3. the boundary (uvicorn) in the background on localhost:$PORT
#   4. a cloudflared quick tunnel in the background; reads its trycloudflare URL
#   5. a $TOKEN_DAYS-day token, scope context.read, checked against the local boundary
#   6. deploys Apex, CMDT policy, credentials (Named Credential URL = tunnel), permset
#   7. assigns the Trust_Gate_Agent permission set to you
#   8. stores the token as ApiToken on the AgentCallouts principal (Connect REST API)
#   9. finds or creates the Einstein Agent user, gives it the permsets (Trust_Gate_Agent and
#      AgentforceServiceAgentUser), then validates and
#      publishes the agent with it (non-fatal; needs Einstein + Agentforce turned on)
#  10. runs the Apex tests and the live checks, prints a summary
#
# Settings (environment): ORG=trustgate PORT=8000 TOKEN_DAYS=7 AGENT_USER=<username>
#   SKIP_AGENT=1 skips step 9; SKIP_TESTS=1 skips the Apex tests.
set -euo pipefail

ORG="${ORG:-trustgate}"
PORT="${PORT:-8000}"
TOKEN_DAYS="${TOKEN_DAYS:-7}"
API="v65.0"
EC="Trust_Gate_Boundary"
PRINCIPAL="AgentCallouts"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
STATE="$ROOT/.trustgate"
mkdir -p "$STATE" && chmod 700 "$STATE"
PY="$ROOT/.venv/bin/python"
NC_FILE="force-app/main/default/namedCredentials/Trust_Gate_Boundary.namedCredential-meta.xml"
AGENT_FILE="force-app/main/default/aiAuthoringBundles/Platts_SDR_Agent/Platts_SDR_Agent.agent"

step() { printf '\n\033[1;31m[%s]\033[0m \033[1m%s\033[0m\n' "$1" "$2"; }
ok()   { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die()  { printf '\n\033[31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
json() { "$PY" -c "import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1], {'d': d}) or '')" "$1"; }

# The repo files we edit for the deploy are restored on exit, whatever happens.
cp "$NC_FILE" "$STATE/nc.bak"
cp "$AGENT_FILE" "$STATE/agent.bak"
restore() { cp "$STATE/nc.bak" "$NC_FILE"; cp "$STATE/agent.bak" "$AGENT_FILE"; }
trap restore EXIT

# ---------------------------------------------------------------------------
step 1/10 "Preflight"
for tool in sf cloudflared curl; do
  command -v "$tool" >/dev/null || die "$tool not found. On a Mac: brew install cloudflared; npm install -g @salesforce/cli"
done
[ -x "$PY" ] || make setup
ok "tools and venv"

ORG_JSON="$(sf org display --target-org "$ORG" --json 2>/dev/null)" \
  || die "No org with alias '$ORG'. Run: sf org login web --alias $ORG   (log in as the org admin)"
ADMIN="$(printf '%s' "$ORG_JSON" | json "d['result']['username']")"
INSTANCE="$(printf '%s' "$ORG_JSON" | json "d['result']['instanceUrl']")"
# Newer sf CLIs print "[REDACTED]" for accessToken in `org display`; ask for it explicitly.
find_token() { "$PY" -c 'import json,re,sys
def walk(x):
    if isinstance(x, dict): x = list(x.values())
    if isinstance(x, list):
        for v in x:
            t = walk(v)
            if t: return t
    elif isinstance(x, str) and re.fullmatch(r"00D\w{12,15}![\w.\-]+", x): return x
try: print(walk(json.load(sys.stdin)) or "")
except Exception: print("")'; }
ACCESS="$(sf org auth show-access-token --target-org "$ORG" --json 2>/dev/null | find_token || true)"
[ -n "$ACCESS" ] || ACCESS="$(printf '%s' "$ORG_JSON" | find_token)"
[ -n "$ACCESS" ] || die "Couldn't read an access token for '$ORG' (sf org auth show-access-token). Update the sf CLI: npm install -g @salesforce/cli"
ORG_ID="$(printf '%s' "$ORG_JSON" | json "d['result']['id']")"
sf data query --target-org "$ORG" --query "SELECT Id FROM Organization" --json >/dev/null 2>&1 \
  || die "'$ADMIN' can't read Organization, so it is not the admin (often the Einstein Agent user).
  Run: sf org logout --target-org $ORG --no-prompt && sf org login web --alias $ORG   and log in with the signup username."
ok "logged in as $ADMIN ($INSTANCE)"

# ---------------------------------------------------------------------------
step 2/10 "Signing key"
if [ -f "$STATE/local.env" ]; then
  # shellcheck disable=SC1091
  . "$STATE/local.env"; ok "reusing .trustgate/local.env"
else
  BOUNDARY_SIGNING_KEY="$("$PY" -c 'import secrets; print(secrets.token_hex(32))')"
  ( umask 077; printf 'BOUNDARY_SIGNING_KEY=%s\n' "$BOUNDARY_SIGNING_KEY" > "$STATE/local.env" )
  ok "generated, saved to .trustgate/local.env (gitignored)"
fi
export BOUNDARY_SIGNING_KEY

# ---------------------------------------------------------------------------
step 3/10 "Boundary on localhost:$PORT"
alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
if alive "$STATE/boundary.pid"; then
  ok "already running (pid $(cat "$STATE/boundary.pid"))"
else
  if curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz"; then
    die "Something else is on port $PORT (maybe 'make demo' with a different key). Stop it, or run: PORT=8001 make org-up"
  fi
  nohup "$ROOT/.venv/bin/uvicorn" trustgate.server:app --port "$PORT" > "$STATE/boundary.log" 2>&1 &
  echo $! > "$STATE/boundary.pid"
  for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz" && break; sleep 1; done
  curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz" || die "Boundary didn't start; see .trustgate/boundary.log"
  ok "started (pid $(cat "$STATE/boundary.pid")); log: .trustgate/boundary.log"
fi

# ---------------------------------------------------------------------------
step 4/10 "Public HTTPS tunnel"
TUNNEL_URL=""
# A quick tunnel can outlive its hostname: after a long sleep Cloudflare drops it, but cloudflared
# keeps running and retrying ("Unauthorized: Tunnel not found"). Reuse it only if it still answers.
if alive "$STATE/tunnel.pid" && [ -s "$STATE/tunnel.url" ] \
   && curl -s -o /dev/null --max-time 8 "$(cat "$STATE/tunnel.url")/healthz"; then
  TUNNEL_URL="$(cat "$STATE/tunnel.url")"; ok "already running: $TUNNEL_URL"
else
  if alive "$STATE/tunnel.pid"; then
    warn "old tunnel $(cat "$STATE/tunnel.url" 2>/dev/null) no longer answers; starting a new one"
    kill "$(cat "$STATE/tunnel.pid")" 2>/dev/null || true; rm -f "$STATE/tunnel.pid" "$STATE/tunnel.url"
  fi
  nohup cloudflared tunnel --no-autoupdate --url "http://localhost:$PORT" > "$STATE/tunnel.log" 2>&1 &
  echo $! > "$STATE/tunnel.pid"
  for _ in $(seq 1 60); do
    TUNNEL_URL="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$STATE/tunnel.log" | head -1 || true)"
    [ -n "$TUNNEL_URL" ] && break; sleep 1
  done
  [ -n "$TUNNEL_URL" ] || die "No tunnel URL after 60 s; see .trustgate/tunnel.log"
  echo "$TUNNEL_URL" > "$STATE/tunnel.url"
  ok "$TUNNEL_URL"
fi
printf '  waiting for the tunnel to answer'
for _ in $(seq 1 45); do
  curl -s -o /dev/null --max-time 5 "$TUNNEL_URL/healthz" && break; printf '.'; sleep 2
done
echo
curl -s -o /dev/null --max-time 5 "$TUNNEL_URL/healthz" && ok "reachable from the internet" \
  || warn "not answering yet (new DNS can take a minute); continuing"

# ---------------------------------------------------------------------------
step 5/10 "Token ($TOKEN_DAYS days, scope context.read)"
TOKEN="$("$PY" -m boundary.auth context.read "$TOKEN_DAYS")"
CODE="$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:$PORT/context/v1/buyer" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"subject_email":"maya.chen57@gmail.example","site":"ENERGY"}')"
[ "$CODE" = "200" ] || die "The local boundary rejected the token ($CODE). It was probably started with another key: make org-down && make org-up"
ok "boundary accepts it (200)"
"$PY" -c 'import sys,time; print(int(time.time()) + int(sys.argv[1]) * 86400)' "$TOKEN_DAYS" > "$STATE/token.expires"

# ---------------------------------------------------------------------------
step 6/10 "Deploy Apex, policy, credentials, permset"
"$PY" - "$NC_FILE" "$TUNNEL_URL" <<'EOF'
import sys, re
path, url = sys.argv[1], sys.argv[2]
s = open(path).read()
s, n = re.subn(r'(<parameterName>Url</parameterName>\s*<parameterType>Url</parameterType>\s*<parameterValue>)[^<]*(</parameterValue>)',
               lambda m: m.group(1) + url + m.group(2), s)
assert n == 1, "Url parameter not found in the Named Credential"
open(path, "w").write(s)
EOF
sf project deploy start --target-org "$ORG" --wait 30 \
  --source-dir force-app/main/default/classes \
  --source-dir force-app/main/default/objects \
  --source-dir force-app/main/default/customMetadata \
  --source-dir force-app/main/default/externalCredentials \
  --source-dir force-app/main/default/namedCredentials \
  --source-dir force-app/main/default/permissionsets
cp "$STATE/nc.bak" "$NC_FILE"
ok "deployed; Named Credential URL = $TUNNEL_URL"

# ---------------------------------------------------------------------------
step 7/10 "Permission set"
assign() {  # $1 = username or empty for the admin
  local out
  if [ -n "$1" ]; then out="$(sf org assign permset --name Trust_Gate_Agent --target-org "$ORG" --on-behalf-of "$1" 2>&1)" || true
  else out="$(sf org assign permset --name Trust_Gate_Agent --target-org "$ORG" 2>&1)" || true; fi
  if printf '%s' "$out" | grep -qiE 'duplicate|already'; then ok "Trust_Gate_Agent already on ${1:-$ADMIN}"
  elif printf '%s' "$out" | grep -qi 'error'; then warn "assign to ${1:-$ADMIN} failed: $(printf '%s' "$out" | tail -2)"
  else ok "Trust_Gate_Agent -> ${1:-$ADMIN}"; fi
}
assign ""

# ---------------------------------------------------------------------------
step 8/10 "ApiToken on the $PRINCIPAL principal"
# Connect REST API, named-credentials/credential. POST creates, PUT replaces. The token goes
# over HTTPS on stdin, never into a debug log or a file in the repo.
BODY="$("$PY" -c 'import json,sys; print(json.dumps({"externalCredential":sys.argv[1],"principalName":sys.argv[2],
  "principalType":"NamedPrincipal","authenticationProtocol":"Custom",
  "credentials":{"ApiToken":{"value":sys.argv[3],"encrypted":True}}}))' "$EC" "$PRINCIPAL" "$TOKEN")"
CRED_URL="$INSTANCE/services/data/$API/named-credentials/credential"
call() {  # $1 method, $2 url
  printf '%s' "$BODY" | curl -s -o "$STATE/cred.out" -w '%{http_code}' -X "$1" "$2" \
    -H "Authorization: Bearer $ACCESS" -H 'Content-Type: application/json' --data-binary @-
}
CODE="$(call POST "$CRED_URL")"
if [ "${CODE:0:1}" != "2" ]; then
  CODE="$(call PUT "$CRED_URL?externalCredential=$EC&principalName=$PRINCIPAL&principalType=NamedPrincipal")"
fi
[ "${CODE:0:1}" = "2" ] || die "Setting ApiToken failed ($CODE): $(head -c 400 "$STATE/cred.out")
  Manual fallback: Setup > Named Credentials > External Credentials > Trust Gate Boundary > $PRINCIPAL > add ApiToken."
rm -f "$STATE/cred.out"
ok "ApiToken set ($CODE)"

# ---------------------------------------------------------------------------
step 9/10 "Agent user and agent"
AGENT="${AGENT_USER:-}"
if [ -z "$AGENT" ]; then
  AGENT="$(sf data query --target-org "$ORG" --json --query \
    "SELECT Username FROM User WHERE Profile.Name = 'Einstein Agent User' AND IsActive = true ORDER BY CreatedDate LIMIT 1" \
    | json "(d['result']['records'] or [{}])[0].get('Username')")"
fi
if [ -z "$AGENT" ]; then
  PROFILE_ID="$(sf data query --target-org "$ORG" --json --query \
    "SELECT Id FROM Profile WHERE Name = 'Einstein Agent User' LIMIT 1" \
    | json "(d['result']['records'] or [{}])[0].get('Id')")"
  if [ -n "$PROFILE_ID" ]; then
    ADMIN_EMAIL="$(sf data query --target-org "$ORG" --json --query \
      "SELECT Email FROM User WHERE Username = '$ADMIN'" | json "d['result']['records'][0]['Email']")"
    AGENT="trustgate.agent.$(printf '%s' "$ORG_ID" | tr 'A-Z' 'a-z')@agentforce.example"
    if sf data create record --target-org "$ORG" --sobject User --values \
      "Username='$AGENT' LastName='Trust Gate Agent' Email='$ADMIN_EMAIL' Alias='tgagent' ProfileId='$PROFILE_ID' TimeZoneSidKey='America/New_York' LocaleSidKey='en_US' EmailEncodingKey='UTF-8' LanguageLocaleKey='en_US'" >/dev/null; then
      ok "created Einstein Agent user $AGENT"
    else
      warn "couldn't create the agent user; create one in Setup > Users (license Einstein Agent) and rerun with AGENT_USER=<username>"
      AGENT=""
    fi
  else
    warn "no 'Einstein Agent User' profile: turn on Einstein and Agentforce in Setup, then rerun"
  fi
else
  ok "agent user $AGENT"
fi

AGENT_OK="skipped"
if [ -n "$AGENT" ]; then
  assign "$AGENT"
  # Without this standard permission set, CLI publish 404s (AgentApiNotFound), a Builder
  # commit fails with no errors, and Preview says "Something went wrong" (found 2026-12-12).
  out="$(sf org assign permset --name AgentforceServiceAgentUser --target-org "$ORG" --on-behalf-of "$AGENT" 2>&1)" || true
  if printf '%s' "$out" | grep -qiE 'duplicate|already'; then ok "AgentforceServiceAgentUser already on $AGENT"
  elif printf '%s' "$out" | grep -qi 'error'; then warn "AgentforceServiceAgentUser -> $AGENT failed: $(printf '%s' "$out" | tail -2)"
  else ok "AgentforceServiceAgentUser -> $AGENT"; fi
  if [ "${SKIP_AGENT:-0}" != "1" ]; then
    "$PY" - "$AGENT_FILE" "$AGENT" <<'EOF'
import sys, re
path, user = sys.argv[1], sys.argv[2]
s = open(path).read()
s = re.sub(r'default_agent_user: "[^"]*"', f'default_agent_user: "{user}"', s, count=1)
open(path, "w").write(s)
EOF
    if sf agent validate authoring-bundle --api-name Platts_SDR_Agent --target-org "$ORG" \
       && sf agent publish authoring-bundle --api-name Platts_SDR_Agent --target-org "$ORG"; then
      AGENT_OK="published"; ok "agent validated and published"
    else
      # Some orgs aren't entitled to the Agent API gateway that publish uses (404 AgentApiNotFound),
      # though validate passes. Deploy the bundle as metadata so it can be published in Agentforce Builder.
      if sf project deploy start --target-org "$ORG" --wait 20 \
           --source-dir force-app/main/default/aiAuthoringBundles >/dev/null 2>&1; then
        AGENT_OK="deployed, publish it in Agentforce Builder"
        warn "CLI publish failed; the bundle is deployed instead. Open Setup > Agentforce Agents, open Platts SDR Agent, Publish, then Activate"
      else
        AGENT_OK="FAILED"; warn "agent step failed; the error above names the line. Rerun just this with: make org-agent"
      fi
    fi
    cp "$STATE/agent.bak" "$AGENT_FILE"
  fi
fi

# ---------------------------------------------------------------------------
step 10/10 "Tests and live checks"
TESTS="skipped"
if [ "${SKIP_TESTS:-0}" != "1" ]; then
  if sf apex run test --target-org "$ORG" --class-names TrustGateTest --class-names BuyerContextActionTest \
       --result-format human --wait 10 > "$STATE/apex-tests.log" 2>&1; then
    TESTS="passed"
  else
    TESTS="FAILED (see .trustgate/apex-tests.log)"
  fi
  grep -E "Outcome|Pass Rate|Tests Ran" "$STATE/apex-tests.log" | sed 's/^/  /' || true
fi
CHECKS="$(sf apex run --target-org "$ORG" --file scripts/org/check_boundary.apex 2>&1 | grep -E "CHECK|Error|error" || true)
$(sf apex run --target-org "$ORG" --file scripts/org/check_datagraph.apex 2>&1 | grep -E "CHECK|Error|error" || true)"
printf '%s\n' "$CHECKS" | sed -E 's/^.*\|DEBUG\|/  /'

BOUNDARY="FAILED"
printf '%s' "$CHECKS" | grep -q "CHECK1 mode=PERSONALIZED" && BOUNDARY="PROVEN (PERSONALIZED)"
GRAPH="not built yet (expected until step 5 of docs/ORG_DEPLOY_TEST.md)"
printf '%s' "$CHECKS" | grep -q "CHECK3 parsed found=true" && GRAPH="PROVEN"

cat <<EOF

============================================================
 Trust Gate org-up: $ORG
   Boundary callout ..... $BOUNDARY
   Apex tests ........... $TESTS
   Agent ................ $AGENT_OK${AGENT:+ (user $AGENT)}
   Data graph ........... $GRAPH
   Tunnel ............... $TUNNEL_URL
   Token expires ........ in $TOKEN_DAYS days
 The boundary and tunnel keep running in the background.
 Stop them: make org-down    Logs: .trustgate/
============================================================
EOF
[ "$BOUNDARY" != "FAILED" ] || exit 1
