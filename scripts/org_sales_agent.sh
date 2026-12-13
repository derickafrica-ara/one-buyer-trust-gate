#!/usr/bin/env bash
# Publish and activate the rep-facing Buyer 360 sales agent. Touches no credentials.
# It reuses the Einstein Agent user that runs the Platts SDR agent (same permission sets).
#   ORG=trustgate AGENT_USER=<username> bash scripts/org_sales_agent.sh
set -uo pipefail
ORG="${ORG:-trustgate}"
NAME="Buyer_360_Sales_Agent"
FILE="force-app/main/default/aiAuthoringBundles/$NAME/$NAME.agent"
PY="$(command -v python3 || command -v python)"

AGENT="${AGENT_USER:-}"
if [ -z "$AGENT" ]; then
  AGENT="$(sf data query --target-org "$ORG" --json --query \
    "SELECT Username FROM User WHERE Profile.Name = 'Einstein Agent User' AND IsActive = true ORDER BY CreatedDate LIMIT 1" \
    | "$PY" -c 'import sys,json; r=json.load(sys.stdin)["result"]["records"]; print(r[0]["Username"] if r else "")' 2>/dev/null)"
fi
[ -n "$AGENT" ] || { echo "No Einstein Agent user found. Rerun with AGENT_USER=<username>."; exit 1; }
echo "agent user: $AGENT"

# The agent user runs the Buyer Brief action, so it needs the updated permission set (deployed by org-buyer360).
sf org assign permset --name Trust_Gate_Agent --target-org "$ORG" --on-behalf-of "$AGENT" >/dev/null 2>&1 || true

cp "$FILE" "$FILE.bak"
trap 'mv "$FILE.bak" "$FILE"' EXIT
"$PY" - "$FILE" "$AGENT" <<'PYEOF'
import sys, re
path, user = sys.argv[1], sys.argv[2]
s = open(path).read()
s = re.sub(r'default_agent_user: "[^"]*"', f'default_agent_user: "{user}"', s, count=1)
open(path, "w").write(s)
PYEOF

if sf agent validate authoring-bundle --api-name "$NAME" --target-org "$ORG" \
   && sf agent publish authoring-bundle --api-name "$NAME" --target-org "$ORG"; then
  echo "published $NAME"
else
  echo "CLI publish failed. Deploying the bundle so it can be published in Agentforce Builder."
  sf project deploy start --target-org "$ORG" --wait 20 --metadata "AiAuthoringBundle:$NAME" \
    && echo "Open Setup > Agentforce Agents > Buyer 360 Sales Agent, Commit Version, then Activate." 
  exit 1
fi
# With several versions the CLI asks which one to activate; a script can't answer a menu.
# VERSION=<n> picks one; otherwise --json runs without the menu (reported to pick the latest).
if [ -n "${VERSION:-}" ]; then ACT=(--version "$VERSION"); else ACT=(--json); fi
sf agent activate --api-name "$NAME" --target-org "$ORG" "${ACT[@]}" \
  && echo "activated $NAME" \
  || echo "Could not activate from the CLI. Open Setup > Agentforce Agents > Buyer 360 Sales Agent and click Activate, or rerun with VERSION=<n>."
