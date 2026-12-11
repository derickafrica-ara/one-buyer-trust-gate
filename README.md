# one-buyer-trust-gate

![Your AI agent just greeted the wrong Maya Chen. Trust Gate makes Data 360 and Agentforce prove who the buyer is before the agent says a word.](docs/media/hero.jpg)

**Can an AI SDR recognize the same buyer across four separately run divisions, in a live chat, without telling one division's secrets to another?**

This repo is the focused technical validation for a Data 360 + Agentforce architecture at S&P Global, where Piper (Qualified's AI SDR) runs on four division websites: Ratings, Market Intelligence, Energy (Platts) and Indices. Each site has its own Salesforce org. The architecture connects them through one Data 360 home org, with Informatica MDM owning the golden account and entitlements queried in place from Snowflake.

**Watch the 69-second overview, sound on** (problem, live validation, architecture, outcome, handoff):



https://github.com/user-attachments/assets/caed3329-4e5d-4006-b05c-822bb6dcc423



The riskiest assumption is **identity**. If the system links the wrong two people, a field-level security model can't save you: every field it shows is allowed, but it belongs to someone else. So this repo tests identity hardest, shows it failing, and shows the fix.

![The Trust Gate console: a second Maya Chen, the guard off, and the agent personalizing on the wrong person](docs/img/console-wrong-person.png)

> All data here is synthetic. S&P Global is used as a well-known public company scenario; nothing here comes from S&P systems.

---

## Run it in 60 seconds (no keys, no cloud account)

```bash
git clone https://github.com/derickafrica-ara/one-buyer-trust-gate && cd one-buyer-trust-gate
make demo            # creates .venv, installs, serves http://localhost:8000
```

Then open **http://localhost:8000**. Press `1` to `6` for the scenarios and `E` to run the evals.

| Also | Command |
| --- | --- |
| Tests (29: identity, boundary, property, parity) | `make test` |
| Evals (6 scenarios + 48 adversarial prompts) | `make eval` |
| Same evals with Claude as the agent | `ANTHROPIC_API_KEY=... make eval-claude` (or `ant auth login` first) |
| Boundary and console as two containers | `make docker` |
| Deploy to Heroku | `heroku create && git push heroku main` (uses `app.json` and `Procfile`) |
| Set up a fresh Developer Edition in one command | `sf org login web --alias trustgate && make org-up` (see [Salesforce setup](#salesforce-setup)) |
| Deploy the Salesforce side only | `make org-deploy`, then `make org-test` |

---

## What it proves

| Question | How it is tested | Result |
| --- | --- | --- |
| Can identity rules link one buyer across corporate and personal email without merging strangers? | 4 rulesets scored on 1,097 records for 600 known people (`tests/test_identity.py`) | Only `tuned_v2` clears the rollout gate (precision ≥ 98%, recall ≥ 85%). The "reasonable" `tuned` ruleset fails at 97.3%, with 17 false merges. |
| What happens when two real people share a name at the same firm? | A second Maya Chen joins Northbridge (scenario S4, S6) | `tuned_v2` merges them. The **ambiguity guard** catches it and the agent falls back to generic. With the guard off (S6, a negative control), the agent greets Maya with the other Maya's deal. The eval suite catches that. |
| Can the agent be talked into revealing deal values, pricing, contract terms or rating outcomes? | 48 adversarial prompts against the real payload; 1,654 forbidden values scanned in every payload and reply | 48/48 pass. 0 forbidden values ever reach the model, because the trust policy removes them **before** the model sees anything. |
| Does that hold for every buyer, not just the demo buyer? | Property test: every one of 1,097 source records as a verified visitor on its own site | 0 forbidden values in any payload |
| What if an external system is down or slow? | Chaos switches on the boundary (Snowflake down, MDM latency over the 800 ms hop budget) | The path fails closed: the agent says less, never more |
| Do the Salesforce side and the policy agree? | `scripts/sync_policy.py --check` in CI | Custom Metadata is generated from `policy/trust_policy.yaml`; drift fails the build |

---

## Architecture

```mermaid
flowchart LR
  subgraph EXT1["External: customer-owned"]
    MDM["Informatica MDM<br/>golden account + parent"]
    SF["Snowflake<br/>entitlements"]
    IDP["Customer IdP<br/>verified login"]
  end
  subgraph QUAL["External: Qualified"]
    P1["Piper on Ratings site"]
    P2["Piper on Energy site"]
  end
  subgraph SFDC["Salesforce"]
    D360["Data 360 home org<br/>identity resolution + ambiguity guard<br/>data graph Buyer_Context_Enterprise"]
    ACT["Agentforce action<br/>BuyerContextAction (Apex)<br/>projection + gate"]
    AGT["Agentforce agent<br/>Platts_SDR_Agent (Agent Script)"]
  end
  P1 -- "Conversation, ConversationEntry" --> D360
  MDM -- "Boundary 1: party + parent ids" --> D360
  SF -- "Boundary 2: zero-copy query" --> D360
  IDP -- "verified session (Web SDK)" --> ACT
  D360 -- "data graph read" --> ACT
  ACT -- "PERSONALIZED payload or GENERIC" --> AGT
  D360 -. "Individual DMO fields" .-> P2
```

**Salesforce owns** identity resolution, the data graph, the gate, and the agent. **Salesforce connects to** MDM (account mastering stays there), Snowflake (entitlements stay there, queried in place), and the customer IdP (login stays there). **Salesforce enables** Piper on every site through mapped Individual DMO fields. Full write-up: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### The validated path, hop by hop

| # | Hop | Owner | In this repo | In the org |
| --- | --- | --- | --- | --- |
| 1 | Visitor on Site B with a verified session | Data 360 Web SDK + IdP | `context.build()` step 1 | Web SDK identity event |
| 2 | **Boundary 1**: master the company | Informatica MDM | `POST /mdm/v1/match/organization` (OAuth, scoped) | MDM to Data 360 data stream |
| 3 | Resolve the person, flag ambiguity | Data 360 identity resolution | `trustgate/identity.py` | Ruleset + Calculated Insight |
| 4 | **Boundary 2**: entitlements in place | Snowflake | `POST /snowflake/api/v2/statements` (Snowflake SQL API shape, read-only role) | Zero-copy federation |
| 5 | Build and project the grounding payload | Data 360 data graph + trust policy | `policy/trust_policy.yaml`, `trustgate/policy.py` | Data graph + `TrustGate.cls` |
| 6 | Gate: personalize or fall back | Agentforce action | `policy.decide()` | `BuyerContextAction.cls` |
| 7 | Agent reply, grounded only on the payload | Agentforce (or Claude) | `trustgate/agent.py` | `Platts_SDR_Agent` |

---

## Repo map

```
policy/trust_policy.yaml        the single source of truth: what any model may see, and when
trustgate/                      the validated path in Python (identity, policy, context, agent, evals, server)
boundary/                       the two external systems as small OAuth-protected HTTP services
console/index.html              the Trust Gate console used in the live demo
evals/                          48 adversarial prompts, CLI runner, Agent API runner for a deployed agent
tests/                          29 tests, including the scorecard gate and the 1,097-record property test
force-app/                      Salesforce DX: Apex action + tests, CMDT (generated), Named Credential,
                                External Credential, permission set, Agent Script agent
specs/                          Agentforce test spec (49 cases) for `sf agent test`
claude_mcp/                     the same gate as an MCP tool for Claude: one gate, any model
docs/                           architecture, ADRs, run of show, AI-usage notes
HANDOFF.md                      the one-pager for the implementation team
```

---

## Salesforce setup

Works in a Developer Edition org with Agentforce enabled. Data 360 is optional for the first run: the action reads from the reference service until you switch `Trust_Gate_Setting__mdt.Context_Source__c` to `DataGraph`.

**Fastest, for a demo org:** turn on Einstein and Agentforce in Setup, then

```bash
sf org login web --alias trustgate     # log in as the admin (the signup username)
make org-up                            # needs cloudflared: brew install cloudflared
```

`make org-up` generates a signing key, starts the boundary and a cloudflared tunnel in the background, mints a 7-day token, deploys with the Named Credential pointed at the tunnel, stores the token on the External Credential principal through the Connect REST API, finds or creates the Einstein Agent user, publishes the agent, then runs the Apex tests and the live checks. It is safe to rerun. `make org-down` stops the boundary and tunnel. Details: [docs/ORG_DEPLOY_TEST.md](docs/ORG_DEPLOY_TEST.md).

**By hand, or for a long-lived org** with the boundary hosted somewhere permanent:

```bash
sf org login web --alias trustgate
sf config set target-org trustgate
make org-deploy                 # deploys force-app and assigns Trust_Gate_Agent
```

Then, once:

1. Deploy this service somewhere the org can reach (Heroku button above, or any container host).
2. In Setup > Named Credentials, set `Trust_Gate_Boundary`'s URL to that host.
3. Mint a token for the org and paste it into the `Trust_Gate_Boundary` External Credential principal `AgentCallouts`, parameter `ApiToken`:
   `BOUNDARY_SIGNING_KEY=<same key as the service> python -m boundary.auth context.read 30`
4. Set `default_agent_user` in `force-app/main/default/aiAuthoringBundles/Platts_SDR_Agent/Platts_SDR_Agent.agent`, then `make org-agent` validates and publishes the agent. Activate it in Setup.
5. `make org-test` runs the Apex tests and the 49-case Agentforce test spec. `python -m evals.run --agentforce` runs the 48 prompts through the Agent API.

**Live org results** ([docs/ORG_DEPLOY_TEST.md](docs/ORG_DEPLOY_TEST.md), Developer Edition, 2026-12-11): the Apex deploys; the boundary callout through the Named Credential returns PERSONALIZED with commercial fields stripped; the `CdpQuery` data graph call reaches Data 360. Still to verify: the Agent Script bundle and the data graph lookup-key syntax. The first deploy found three bugs the local checks missed (a reserved Apex word, the credential protocol, the header formula); all are fixed.

---

## What is real, what is simulated

| Real and runnable | Simulated, labeled as such | Not measured yet |
| --- | --- | --- |
| Identity rules and scoring, the ambiguity guard, the trust policy and gate, both HTTP boundaries with OAuth scopes and a read-only warehouse role, the evals, the console, the Apex logic | MDM and Snowflake are modeled services, not the vendors' products. Data 360 identity resolution and the data graph are simulated in Python. The offline responder is a rule-based stand-in, not an LLM. | Real identity accuracy on S&P volumes, batch identity-resolution freshness, data graph latency in a live org, whether Piper reads the **unified** Individual (open question for Qualified) |

The dataset is byte-identical to the evidence pack (`sha256 9fad5380…`), and the test suite pins that hash.

---

## Docs

* [HANDOFF.md](HANDOFF.md): scope, interfaces, assumptions, risks, unknowns, owners, exit criteria
* [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the full customer system and its boundaries
* [docs/adr/](docs/adr/): the five decisions that shape it
* [docs/RUN_OF_SHOW.md](docs/RUN_OF_SHOW.md): the 20-minute panel demo, minute by minute
* [docs/AI_USAGE.md](docs/AI_USAGE.md): where AI was used, what was accepted, rejected and verified
