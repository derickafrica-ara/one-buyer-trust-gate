# Org deploy test (Developer Edition, from a Mac)

Goal: turn the three "verify on first deploy" items into proven facts.

| # | Item | Proven when |
|---|------|-------------|
| 1 | Named Credential `Authorization` header formula + External Credential token | `make org-check` prints `CHECK1 mode=PERSONALIZED` and the boundary log shows a `200` on `/context/v1/buyer` |
| 2 | Agent Script bundle and its variable bindings to the Apex action | `make org-agent` validates and publishes with no errors, and Agentforce Builder preview shows **Get Buyer Context** running |
| 3 | `ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys` lookup-key syntax and response envelope | `make org-check` prints `CHECK3 raw=...` with data, and `CHECK3 parsed found=true` |

## Results so far (Developer Edition, 2026-12-11 and 12)

| Item | Status | What the first deploy taught us |
|------|--------|---------------------------------|
| Apex compiles in a real org | **Proven** | `blob` is a reserved Apex identifier; the CI parser accepted it, the org did not. Fixed, and CI now checks reserved words. |
| 1. Named Credential header + token | **Proven** | The External Credential must use the **Custom** protocol (No Authentication has no principal parameters). The header formula must wrap the whole expression: `{!'Bearer ' & $Credential.Trust_Gate_Boundary.ApiToken}`; `'Bearer ' & {!...}` sends the quote and ampersand literally. Result: `CHECK1 mode=PERSONALIZED`, with deal values, pricing and contract terms absent from the projected context. |
| 3. `CdpQuery` data graph read | **Proven** | Data graph `Buyer_Context_Enterprise` (Unified Individual + Unified Contact Point Email) returns Maya: `CHECK3 parsed found=true`. Two lessons: the graph only accepts a lookup on its primary key or a declared secondary lookup (a secondary lookup is permanent and billable, so the demo resolves email to unified ID with Data 360 SQL first), and `JSON.serialize` on a `CdpQueryOutput` with rows throws, so the class reads the row's string form. The gate still answers GENERIC from this source until the graph carries `identity_match_confidence__c` and `profile_refreshed_at__c`. |
| 2. Agent Script bundle | **Proven** | Agentforce Preview ran **Get Buyer Context**, the callout reached the boundary (`POST /context/v1/buyer` 200), the gate returned PERSONALIZED, and Output Evaluation marked the answer GROUNDED. It named the buyer's Platts subscription and nothing from Ratings. Four lessons: the agent user needs the standard **AgentforceServiceAgentUser** permission set (without it, CLI publish 404s with `AgentApiNotFound`, a Builder commit fails with no errors, and Preview says "Something went wrong"); in the new Builder, **Commit Version** is publish, then **Activate**; `mutable` variables are not filled from Preview's Context Variables panel, so the bundle gives them safe defaults; and any user making the callout needs Read on **UserExternalCredential** (now in `Trust_Gate_Agent`). Without that last one the gate fails closed: GENERIC, "context unavailable". |
| Token for Connect REST | **Fixed** | `sf org display --json` now redacts the access token; `org_up.sh` uses `sf org auth show-access-token`. |

## Live identity resolution, 2026-12-12

`scripts/org/load_synthetic.py` loaded the evidence-pack set (`trustgate.synth`, seed 42; all synthetic) into the Developer Edition org: 50 accounts and 1,097 contacts, Department = division. Contact_Home carried them into Data 360, and ruleset **Trust Gate Exact Email** (`TGEM`: one rule, exact match on Contact Point Email > Email Address) ran on them. Counts come from Data 360 SQL; pair scores compare the Unified Link table with `ground_truth_person_id`.

| Measure | Live org | Local model (`identity.score`, `email_only`) |
|---|---|---|
| Source records (`ssot__Individual__dlm`) | 1,097 | 1,097 |
| Unified profiles (`UnifiedssotIndividualTgem__dlm`) | 679 | |
| Ground-truth persons | 600 | 600 |
| Consolidation rate (1 - 679 / 1,097) | 38.1% | |
| Pairwise precision | 1.000 (0 false merges) | 1.0 |
| Pairwise recall | 0.820 (505 of 616 true pairs; 111 missed) | 0.8198 |
| People split across more than one profile | 79 | |
| Maya Chen split | **Yes**: 2 profiles, work email (`mchen057@northbridgefg.example`, Ratings + MI) and personal Gmail (`maya.chen57@gmail.example`, Energy) | |

What it shows: Data 360 reproduces the local scorecard for exact email exactly. Email alone never merges strangers, but it cannot join a buyer's personal email to her work email, which is the cross-site recognition gap the plan's `tuned_v2` ruleset (MDM parent + name) closes. CHECK3 still finds exactly one profile for `maya.chen57@gmail.example`.

Notes: the org's standard Contact duplicate rule blocked 2 of the 1,097 rows in bulk (same synthetic person, second division); the loader inserts those through Apex with `allowSave`, leaving the rule unchanged. Email matching ignored case: 679 equals the count of distinct lower-cased emails. Data storage was 2% before the load (Setup > Storage Usage recalculates later; about 2.3 MB of 5 MB expected).

### Live tuned ruleset (TGTN), 2026-12-12

A second ruleset, **Trust Gate Tuned** (`TGTN`), runs beside `TGEM` on the same 1,097 records; `TGEM`, the data graph and the Apex lookup are unchanged (TGEM still has 679 profiles). It mirrors the local `tuned` ruleset (`trustgate/identity.py`):

- R1: Contact Point Email > Email Address, Exact Normalized.
- R2: Individual First Name (Fuzzy, medium precision) + Last Name (Exact) + same firm.

How the firm reaches Data 360: Data 360 rejected name + Individual Primary Account (Contact.AccountId) as "too weak" (UI and API, with fuzzy or exact first name). It accepts its standard name + address shape: Address Line 1 (Exact Normalized), City (Exact) and Country (Exact Normalized), on the City and Country id fields. So `load_synthetic.py --update-mdm` writes each contact's MDM parent into its Mailing address as a synthetic HQ (`MDM-1029 Synthetic HQ`, New York, United States), and Contact_Home carries it into Contact Point Address. The address stands for the MDM parent, so subsidiaries roll up to their parent firm, as in the local model.

| Measure | Live org (`TGTN`) | Local model (`tuned`, clustered) |
|---|---|---|
| Unified profiles (`UnifiedssotIndividualTgtn__dlm`) | 591 | 591 |
| Pairwise precision | 0.9731 (616 true, 17 false merges) | 0.9731 (17 false merges) |
| Pairwise recall | 1.000 (616 of 616; 0 missed) | 1.0 |
| People split across more than one profile | 0 | |
| Maya Chen | **One profile**: RATINGS-00112, MI-00114 and ENERGY-00113 (personal Gmail) | one profile |

Sample false merges (all synthetic): two different people named James Rossi at MDM-1029 (`jrossi066@…` RATINGS-00133 / MI-00135 and `jrossi491@…` MI-00911 / ENERGY-00910), and two Linda Patels at MDM-1022 (INDICES-01005 and RATINGS-00587). Same name, same firm, different email: the name + firm rule cannot tell them apart.

What it shows: the tuned rule closes the email gap (Maya becomes one buyer, recall 0.820 to 1.000) at the cost of 17 namesake merges (precision 1.000 to 0.973). The 17 pairs sit in 9 profiles, live and in the local `cluster_report`: the guard in `identity.confidence` marks all 9 LOW: 6 on the same-division signal, including James Rossi (two MI records in one profile), and the other 3 on the email-conflict signal added on 2026-12-12 (two different work emails in one profile). Before that second signal, 3 would have reached the agent. Data 360's fuzzy first name scored the same as the local nickname table on this set: no pair depended on a nickname.

## Fast path: one command (about 10 minutes)

Developer Edition orgs expire, so the whole setup below is scripted. On the Mac, with the tools from step 0:

1. Sign up for the org and turn on **Einstein** and **Agentforce** in Setup (step 1, items 1 and 2). These two switches have no API.
2. Run:

```bash
sf org login web --alias trustgate     # log in as the admin (the signup username)
make org-up
```

`make org-up` (`scripts/org_up.sh`) does steps 2 to 4 for you:

| # | What it does | Replaces |
|---|--------------|----------|
| 1 | Checks `sf`, `cloudflared`, the venv, and that you are logged in as the admin | the `Organization not supported` trap |
| 2 | Generates a signing key once, in `.trustgate/local.env` (gitignored, mode 600) | `openssl rand` + copy/paste |
| 3 | Starts the boundary on `localhost:8000` in the background | terminal A |
| 4 | Starts a cloudflared quick tunnel and reads its `trycloudflare.com` URL | terminal B |
| 5 | Mints a 7-day token and proves the local boundary accepts it | terminal C |
| 6 | Deploys Apex, policy, credentials and permset, with the Named Credential URL set to the tunnel (the repo file is restored afterwards) | Setup > Named Credentials > Edit URL |
| 7 | Assigns `Trust_Gate_Agent` to you | |
| 8 | Stores the token as `ApiToken` on the `AgentCallouts` principal through the Connect REST API (`named-credentials/credential`), so it never lands in a debug log | Setup > External Credentials > add parameter |
| 9 | Finds the Einstein Agent user, or creates one; gives it the permset; puts it in the `.agent` file for the publish only; validates and publishes the agent | step 1 item 3, step 4 |
| 10 | Runs the Apex tests and both live checks, then prints a summary | `make org-check` |

It is safe to rerun: a running boundary, tunnel and key are reused. Settings: `ORG=myalias`, `PORT=8001`, `TOKEN_DAYS=7`, `AGENT_USER=<username>`, `SKIP_AGENT=1`, `SKIP_TESTS=1`. Logs are in `.trustgate/`. `make org-down` stops the boundary and tunnel; the key stays, so the token keeps working after the next `make org-up`.

The quick tunnel gets a new URL every time it restarts (for example after the Mac sleeps). Rerun `make org-up`; it redeploys the Named Credential with the new URL. After a long sleep Cloudflare can drop the tunnel while `cloudflared` keeps running; `make org-up` now notices the old URL no longer answers and replaces it. On the morning of a demo, open the lid, then run `make boundary-diag` and expect local and tunnel 200.

Still by hand: the data graph (step 5), because Data 360 provisioning has no API worth scripting for a 7-day org, and activating the agent in Agentforce Builder.

**The org you set up by hand on 2026-12-11:** there the `Authorization` header lives on the External Credential. `make org-up` deploys the header on the Named Credential (as in the repo), so the callout would carry two. Delete the External Credential's custom header first, or just use the script on a fresh org.

The manual steps below are kept as the reference for what the script does.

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

3. The agent user needs the standard **AgentforceServiceAgentUser** permission set (`make org-up` assigns it). Then in Agentforce Builder, open **Platts SDR Agent (Trust Gate)**, click **Commit Version**, then **Activate**, and use **Preview**. Ask about oil price benchmarks. The trace should show **Get Buyer Context** running once. In preview there is no verified session, so the correct answer is **GENERIC**. That is the gate working.
4. Optional: `make org-test` also runs the 49-case Agentforce test spec.

If validation fails, the error names the line. Fix the `.agent` file, rerun `make org-agent`, and note what changed: that is your "here's what I learned on first deploy" story for the deep dive.

## 5. Item 3: the data graph (2 to 3 h, mostly waiting)

Only once Data 360 shows as provisioned.

1. In CRM, create account **Northbridge Financial Group** and contact **Maya Chen**, email `maya.chen57@gmail.example`. Synthetic only.
2. Data Cloud app > **Data Streams** > New > **Salesforce CRM** > Contact (the standard bundle maps Contact to Individual and Contact Point Email). Deploy and wait for the first refresh.
3. **Identity Resolutions** > New ruleset on Individual, match rule **Exact email**. Run it.
4. **Data Graphs** > New: name `Buyer_Context_Enterprise`, primary object the unified Individual, with its contact point email related. Save and wait until it is ready.
5. `scripts/org/check_datagraph.apex` and `DataGraphContextSource.cls` look Maya up in two hops: a Data 360 SQL query turns her email into the unified individual ID, then the graph is read by that ID (`[UnifiedssotIndividualTgem__dlm.ssot__Id__c=<id>]`). The unified DMO names carry the ruleset ID (`TGEM` here); change them if yours differs. A direct email lookup needs Email Address set as a secondary lookup on the graph, which Salesforce says cannot be deleted and affects billing, so the demo org does without it.
6. `make org-check`. Pass: `CHECK3 raw=` shows Maya's record and `CHECK3 parsed found=true`. Verified 2026-12-12 in the demo org.
7. To run the action on Data 360 instead of the boundary, set `Context_Source__c` on `Trust_Gate_Setting.Default` to `DataGraph`. The gate still answers GENERIC until the graph carries `identity_match_confidence__c` (HIGH) and `profile_refreshed_at__c`; the graph built in step 4 has neither yet.

## Record the results

Take one screenshot per item (the terminal output and the agent preview trace). Update the README line "Not yet verified against a live org" to list what passed and the date. Anything that didn't pass stays labeled "verify", which is still an honest answer in the panel.
