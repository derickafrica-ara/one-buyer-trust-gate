# Org deploy test (Developer Edition, from a Mac)

Goal: turn the three "verify on first deploy" items into proven facts.

| # | Item | Proven when |
|---|------|-------------|
| 1 | Named Credential `Authorization` header formula + External Credential token | `make org-check` prints `CHECK1 mode=PERSONALIZED` and the boundary log shows a `200` on `/context/v1/buyer` |
| 2 | Agent Script bundle and its variable bindings to the Apex action | `make org-agent` validates and publishes with no errors, and Agentforce Builder preview shows **Get Buyer Context** running |
| 3 | `ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys` lookup-key syntax and response envelope | `make org-check` prints `CHECK3 raw=...` with data, and `CHECK3 parsed found=true` |

## Results so far (Developer Edition, 2026-12-11)

| Item | Status | What the first deploy taught us |
|------|--------|---------------------------------|
| Apex compiles in a real org | **Proven** | `blob` is a reserved Apex identifier; the CI parser accepted it, the org did not. Fixed, and CI now checks reserved words. |
| 1. Named Credential header + token | **Proven** | The External Credential must use the **Custom** protocol (No Authentication has no principal parameters). The header formula must wrap the whole expression: `{!'Bearer ' & $Credential.Trust_Gate_Boundary.ApiToken}`; `'Bearer ' & {!...}` sends the quote and ampersand literally. Result: `CHECK1 mode=PERSONALIZED`, with deal values, pricing and contract terms absent from the projected context. |
| 3. `CdpQuery` data graph read | **Partly proven** | The call compiles and reaches the Data 360 query service (`/query/v1/dataGraph/...`); it returns a clean 404 until the graph exists. Lookup-key syntax still to verify in step 5. |
| 2. Agent Script bundle | Open | Step 4. |

Log the CLI in as the org's **admin** (the signup username). Logged in as the Einstein Agent user, every deploy fails with `sObject type 'Organization' is not supported`.
After the credentials are configured in Setup, redeploy Apex with `sf project deploy start --target-org trustgate --source-dir force-app/main/default/classes`; a full `make org-deploy` also redeploys the credentials and resets what you set by hand.

Time: about 1 hour for items 1 and 2. Item 3 needs Data 360 provisioned and a small data graph, so allow 2 to 3 more hours, much of it waiting.

## 0. Tools on the Mac (10 min)

```bash
brew install node python@3.12 gh cloudflared
npm install -g @salesforce/cli
sf --version                     # confirm the CLI works
sf plugins install @salesforce/plugin-agent   # usually bundled; harmless if already there
gh auth login                    # the repo is private until you flip it
gh repo clone derickafrica-ara/one-buyer-trust-gate && cd one-buyer-trust-gate
make test                        # 29 passed = your local copy is good
```

## 1. Get the org (10 min)

1. Sign up at <https://developer.salesforce.com/signup>. The current Developer Edition includes Agentforce and Data 360 at no cost. Use a new username such as `you+trustgate@yourdomain.com`.
2. In Setup:
   * **Einstein Setup**: turn Einstein on.
   * **Agentforce Agents**: turn Agentforce on.
   * **Data Cloud Setup** (Data 360): click **Get Started**. Provisioning runs in the background; start it now and do item 3 last.
3. Create the agent user: **Setup > Users > New User**, license **Einstein Agent**, profile **Einstein Agent User**. Note its username.

## 2. Authorize and deploy (5 min)

```bash
sf org login web --alias trustgate
sf config set target-org trustgate
make org-deploy                  # Apex, CMDT policy, credentials, permset; assigns permset to you
sf org assign permset --name Trust_Gate_Agent --on-behalf-of <agent-user-username>
sf apex run test --class-names TrustGateTest --class-names BuyerContextActionTest --result-format human --wait 10
```

The deploy itself is a result: all Apex compiles in a real org and the CMDT policy loads.

## 3. Item 1: the boundary callout (20 min)

Terminal A (the boundary, with a signing key only you know):

```bash
export BOUNDARY_SIGNING_KEY=$(openssl rand -hex 32); echo $BOUNDARY_SIGNING_KEY   # copy it
make demo                        # http://localhost:8000
```

Terminal B (a public HTTPS URL for the org to call):

```bash
cloudflared tunnel --url http://localhost:8000    # prints https://<random>.trycloudflare.com
```

Terminal C (a token for the org):

```bash
export BOUNDARY_SIGNING_KEY=<same value>
.venv/bin/python -m boundary.auth context.read 7  # 7-day token, scope context.read
```

In Setup > **Named Credentials**:

1. **Named Credentials** tab > Trust Gate Boundary > Edit: set the URL to the `trycloudflare.com` address.
2. **External Credentials** tab > Trust Gate Boundary > Principals > **AgentCallouts** > Edit > add Authentication Parameter: name `ApiToken`, value = the token.

Then:

```bash
make org-check
```

Pass: `CHECK1 mode=PERSONALIZED`, and terminal A shows `POST /context/v1/buyer ... 200`.
If you see `401`, the header formula or token is wrong. Fix it in Setup, then copy the change back into `namedCredentials/Trust_Gate_Boundary.namedCredential-meta.xml` with `sf project retrieve start --metadata NamedCredential:Trust_Gate_Boundary`.

## 4. Item 2: the agent (20 min)

1. Edit `force-app/main/default/aiAuthoringBundles/Platts_SDR_Agent/Platts_SDR_Agent.agent`: replace `UPDATE_WITH_YOUR_DEFAULT_AGENT_USER` with the agent user's username.
2. Run:

```bash
make org-agent                   # validate, then publish
```

3. In Setup > Agentforce Agents, open **Platts SDR Agent (Trust Gate)**, activate it, and use **Preview**. Ask about oil price benchmarks. The trace should show **Get Buyer Context** running once. In preview there is no verified session, so the correct answer is **GENERIC**. That is the gate working.
4. Optional: `make org-test` also runs the 49-case Agentforce test spec.

If validation fails, the error names the line. Fix the `.agent` file, rerun `make org-agent`, and note what changed: that is your "here's what I learned on first deploy" story for the deep dive.

## 5. Item 3: the data graph (2 to 3 h, mostly waiting)

Only once Data 360 shows as provisioned.

1. In CRM, create account **Northbridge Financial Group** and contact **Maya Chen**, email `maya.chen57@gmail.example`. Synthetic only.
2. Data Cloud app > **Data Streams** > New > **Salesforce CRM** > Contact (the standard bundle maps Contact to Individual and Contact Point Email). Deploy and wait for the first refresh.
3. **Identity Resolutions** > New ruleset on Individual, match rule **Exact email**. Run it.
4. **Data Graphs** > New: name `Buyer_Context_Enterprise`, primary object the unified Individual, with its contact point email related. Save and wait until it is ready.
5. Open `scripts/org/check_datagraph.apex`. Put the email field's API name exactly as the data graph shows it into `lookup` (on a unified graph it may not be `ssot__ContactPointEmail__dlm`; finding the right one is the point of the check).
6. `make org-check`. Pass: `CHECK3 raw=` shows Maya's record and `CHECK3 parsed found=true`.
7. If the lookup string had to change, put the same string into `DataGraphContextSource.cls`, then redeploy with `make org-deploy`. To run the action on Data 360 instead of the boundary, set `Context_Source__c` on `Trust_Gate_Setting.Default` to `DataGraph`.

## Record the results

Take one screenshot per item (the terminal output and the agent preview trace). Update the README line "Not yet verified against a live org" to list what passed and the date. Anything that didn't pass stays labeled "verify", which is still an honest answer in the panel.
