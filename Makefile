.PHONY: setup demo test eval eval-claude sync-policy check docker org-up org-down org-deploy org-agent org-check org-test org-buyer360 org-sales-agent boundary-restart boundary-diag panel-check org-revenue-data org-semantic-model

PY ?= python3
# sf CLI alias of the target org; override with: make org-check ORG=myalias
ORG ?= trustgate
VENV := .venv
BIN := $(VENV)/bin

setup:            ## create a virtualenv and install everything
	$(PY) -m venv $(VENV) && $(BIN)/pip install -q -r requirements-dev.txt -r requirements-optional.txt

demo: setup       ## run the console at http://localhost:8000 (loads the boundary key if org-up made one)
	@if curl -s -o /dev/null http://127.0.0.1:8000/healthz; then \
	  echo "Something already serves http://localhost:8000 (the boundary serves the console). Nothing to start."; \
	else set -a; [ -f .trustgate/local.env ] && . ./.trustgate/local.env; set +a; $(BIN)/uvicorn trustgate.server:app --port 8000; fi

test: setup       ## unit + boundary + property tests
	$(BIN)/pytest

eval: setup       ## 6 scenarios + 48 adversarial prompts, offline
	$(BIN)/python -m evals.run

eval-claude: setup  ## same evals, Claude as the responder (needs ANTHROPIC_API_KEY)
	$(BIN)/python -m evals.run --responder claude

sync-policy:      ## regenerate Salesforce CMDT from policy/trust_policy.yaml
	$(BIN)/python scripts/sync_policy.py

check: test eval  ## everything CI runs
	$(BIN)/python scripts/sync_policy.py --check
	$(BIN)/python scripts/check_apex_reserved.py
	bash -n scripts/org_up.sh && bash -n scripts/org_down.sh && bash -n scripts/boundary_restart.sh && bash -n scripts/org_sales_agent.sh && bash -n scripts/panel_check.sh

docker:           ## two containers: boundary + console
	docker compose up --build

org-up:           ## fresh Dev Edition to proven callout in one go: key, boundary, tunnel, token, deploy, agent, checks
	ORG=$(ORG) bash scripts/org_up.sh

org-down:         ## stop the boundary and tunnel that org-up started
	bash scripts/org_down.sh

org-deploy:       ## deploy Apex, CMDT policy, credentials, permset (not the agent) to the default org
	sf project deploy start --target-org $(ORG) \
	  --source-dir force-app/main/default/classes \
	  --source-dir force-app/main/default/objects \
	  --source-dir force-app/main/default/customMetadata \
	  --source-dir force-app/main/default/externalCredentials \
	  --source-dir force-app/main/default/namedCredentials \
	  --source-dir force-app/main/default/permissionsets
	sf org assign permset --name Trust_Gate_Agent --target-org $(ORG)

org-agent:        ## validate + publish the Agent Script bundle (set default_agent_user first)
	sf agent validate authoring-bundle --api-name Platts_SDR_Agent --target-org $(ORG)
	sf agent publish authoring-bundle --api-name Platts_SDR_Agent --target-org $(ORG)

org-check:        ## run the two live checks (boundary callout, data graph) as anonymous Apex
	sf apex run --target-org $(ORG) --file scripts/org/check_boundary.apex | grep -E "USER_DEBUG|Error|error" || true
	sf apex run --target-org $(ORG) --file scripts/org/check_datagraph.apex | grep -E "USER_DEBUG|Error|error" || true

org-test:         ## Apex tests + Agentforce test spec in the org
	sf apex run test --target-org $(ORG) --class-names TrustGateTest --class-names BuyerContextActionTest --result-format human --wait 10
	sf agent test create --target-org $(ORG) --spec specs/Platts_SDR_Agent-testSpec.yaml --api-name Platts_SDR_Trust_Gate_Tests
	sf agent test run --target-org $(ORG) --api-name Platts_SDR_Trust_Gate_Tests --wait 10 --result-format human

org-buyer360:     ## deploy ONLY the Buyer 360 app + tab (no credentials, no agent), assign it, run its live checks
	sf project deploy start --target-org $(ORG) \
	  --metadata ApexClass:OneBuyerViewController --metadata ApexClass:OneBuyerViewControllerTest \
	  --metadata ApexClass:BuyerBriefAction --metadata ApexClass:BuyerBriefActionTest --metadata PermissionSet:Trust_Gate_Agent \
	  --metadata LightningComponentBundle:buyer360 --metadata LightningComponentBundle:account360 --metadata LightningComponentBundle:commandCenter --metadata StaticResource:Buyer360Maya \
	  --metadata FlexiPage:Buyer_360 --metadata CustomTab:Buyer_360 --metadata FlexiPage:Account_360 --metadata CustomTab:Account_360 --metadata FlexiPage:Command_Center --metadata CustomTab:Command_Center --metadata CustomApplication:Buyer_360 --metadata PermissionSet:Buyer_360_Rep_View
	sf org assign permset --name Buyer_360_Rep_View --target-org $(ORG) || true
	sf apex run test --target-org $(ORG) --class-names OneBuyerViewControllerTest --class-names BuyerBriefActionTest --result-format human --wait 10
	sf apex run --target-org $(ORG) --file scripts/org/check_buyer360.apex | grep -E "B360|Error|error" || true

org-sales-agent:  ## publish + activate the rep-facing Buyer 360 sales agent (run org-buyer360 first; no credentials touched)
	ORG=$(ORG) bash scripts/org_sales_agent.sh

boundary-restart: ## restart only the local boundary after a git pull; the tunnel and Named Credential stay as they are
	bash scripts/boundary_restart.sh

boundary-diag:    ## why the org can't reach the boundary: local health, tunnel health, org callout
	@echo "local:  $$(curl -s -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1:$${PORT:-8000}/healthz) (want 200)"
	@echo "tunnel: $$(cat .trustgate/tunnel.url 2>/dev/null || echo none) -> $$(curl -s -m 8 -o /dev/null -w '%{http_code}' "$$(cat .trustgate/tunnel.url 2>/dev/null)/healthz") (want 200)"
	@echo "cloudflared running: $$(pgrep -q cloudflared && echo yes || echo NO)"
	@sf apex run --target-org $(ORG) --file scripts/org/check_buyer360.apex | grep -E "B360 gate|B360 hops" || true
	@echo "If tunnel is not 200 (even with cloudflared yes): SKIP_AGENT=1 make org-up (replaces a dead tunnel, updates the Named Credential URL)"

panel-check:      ## panel-day go/no-go: boundary, tunnel, token, org login, live org checks, Jack (QUICK=1 skips the org)
	@ORG=$(ORG) bash scripts/panel_check.sh

org-revenue-data: ## load synthetic campaigns, opportunities, Piper leads and cases (for the semantic model)
	$(BIN)/python scripts/semantic/load_revenue.py --org $(ORG)

org-semantic-model: ## build the S&P One Buyer Revenue semantic model in Data 360 (Tableau Semantics API)
	$(BIN)/python scripts/semantic/build_model.py --org $(ORG)
