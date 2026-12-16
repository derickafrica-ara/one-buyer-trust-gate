# One Buyer Trust Gate

![Your AI agent just greeted the wrong Maya Chen. Trust Gate makes Data 360 and Agentforce prove who the buyer is before the agent says a word.](docs/media/hero.jpg)

### One buyer, four front doors.

Your customers know one S&P. Today, your AI treats them like four strangers. Salesforce can give every S&P website the same view of the same customer. This repo proves it can do that without ever greeting the wrong one.

## The customer problem

S&P Global sells data and analytics to banks, asset managers and energy traders. It runs four divisions, each with its own website and its own Salesforce org: **Ratings**, **Market Intelligence**, **Energy (Platts)** and **Indices**. An AI sales agent (Piper, from Qualified) answers visitors on each site. None of the four can see what the others already know about the same buyer, so S&P pays to re-introduce itself to customers it already has.

| | The problem in one line | Tag |
| --- | --- | --- |
| **$12M to $15M** | of pipeline a year starts cold with a buyer another division already serves | Assumption: working estimate |
| **3 in 10** | qualified chats come from accounts another S&P division already knows | Assumption |
| **4 times a stranger** | Maya visits four S&P sites and each Piper greets her as new | Synthetic: Maya's week |
| **4 Pipers, 0 shared memory** | each division's agent sees only its own org | Assumption |

Illustrative sizing: $40M to $50M of Piper-sourced pipeline a year, times 30% from already-known accounts. Every input is an Assumption, to be replaced with S&P's own numbers in Phase 0. Fact: Ratings is the largest segment, with $1.34B of revenue in Q2 2026, up 17%.

Maya Chen at Northbridge Financial Group (Synthetic) researches a credit rating on Monday and asks about oil benchmarks on Wednesday, and the Energy site treats her like a stranger. Two divisions may chase her at once.

The fix sounds simple: connect the four orgs through Data 360, recognize Maya wherever she shows up, and let the agent greet her with context. The risk is in the word "recognize". If identity matching links the wrong two people, the agent will happily share one buyer's history with someone else, and every field it shows will be one it was allowed to show.

> S&P Global is a public company used as a realistic scenario. All data in this repo is synthetic; nothing comes from S&P systems.

## What the live demo shows

The 20-minute demo opens in a Salesforce Developer Edition org, in one Lightning app with three tabs. The full clock is in [docs/RUN_OF_SHOW.md](docs/RUN_OF_SHOW.md).

| Stop | What you see | What is real |
| --- | --- | --- |
| **Command Center** | One rep's morning with a "second brain": the brief, the forecast, and *Thursday with Maya Chen*, which opens Buyer 360 | A simulation: every name and number is Synthetic and nothing on the page calls an API. See [docs/BUYER_360.md](docs/BUYER_360.md#command-center-tab-added-2026-12-15-art-of-the-possible). |
| **Buyer 360** | The *Four front doors* strip (*Before: 4 separate Pipers*, then *With Buyer 360*), the unified profile, what the agent may see and what it held back, and a live agent reply | Live: the Energy door calls the Trust Gate; the other doors are Synthetic. Piper reads mapped Individual fields, not this page. |
| **Data 360 and Agentforce** | Identity resolution, the data graph, the *S&P One Buyer Revenue* semantic model, then Agentforce Builder and Preview | Live in the org. The agent reads the data graph, not the semantic model, which feeds analytics. |

## What this repo is

This repo tests that one risky assumption before anyone builds the rest. It's a working model of the path a buyer's identity takes from a website visit to an agent's reply, with a **Trust Gate** in the middle that decides how much the agent is allowed to know.

The gate gives the agent one of two answers:

* **PERSONALIZED**: the login is verified, the identity match is high confidence, and the profile is fresh. The agent gets a trimmed context with no deal values, pricing, contract terms or rating outcomes. If the buyer has no active subscription on this site, the context simply has none to show.
* **GENERIC**: anything less certain, such as an anonymous visitor, a stale profile, or two people who look like the same person. The agent says less, never more.

Watch the 69-second overview, sound on:

https://github.com/user-attachments/assets/caed3329-4e5d-4006-b05c-822bb6dcc423

## Who it's for

* **Salesforce architects** designing Data 360 identity resolution across several orgs, who want to see where it can go wrong and how to catch it.
* **Agentforce builders** who need an agent action that keeps sensitive fields out of the model, enforced in data rather than in the prompt.
* **Anyone reviewing this architecture** who wants proof rather than slides: you can run every claim below on a laptop in a minute.

## Why download it

* **It runs with no keys and no cloud account.** One command starts the console, the services and the evals.
* **It shows the failure, not just the happy path.** Press `6` in the console and watch the agent greet the wrong Maya Chen when the safety check is turned off.
* **It deploys to a real org.** One more command sets up a free Developer Edition with the Apex action, the credentials and the agent.
* **It's a reusable pattern.** The same gate works for Agentforce and for Claude, so changing models doesn't change what a model is allowed to see.

---

## Run it in 60 seconds

```bash
git clone https://github.com/derickafrica-ara/one-buyer-trust-gate && cd one-buyer-trust-gate
make demo            # creates .venv, installs, serves http://localhost:8000
```

Open **http://localhost:8000**. Press `1` to `6` to play the scenarios and `E` to run the evals.

| Key | What happens | Gate answer |
| --- | --- | --- |
| 1 | Maya logs in on the Energy site with an active subscription | PERSONALIZED |
| 2 | An anonymous visitor | GENERIC |
| 3 | Maya logs in, but her subscription has expired | PERSONALIZED, with no subscription to mention |
| 4 | The identity data is six hours behind | GENERIC |
| 5 | A second Maya Chen joins Northbridge; the ambiguity guard catches it | GENERIC |
| 6 | Same as 5 with the guard **off**: the agent greets the wrong Maya, and the evals flag it | PERSONALIZED, on the wrong person |

![The Trust Gate console: a second Maya Chen, the guard off, and the agent personalizing on the wrong person](docs/img/console-wrong-person.png)

---

## What's in the box

| Piece | What it does |
| --- | --- |
| `policy/trust_policy.yaml` | The rules: which fields any model may see, and under what conditions. Everything else reads from this file. |
| `trustgate/` | The buyer's path in Python. `identity.py` matches people across divisions, `policy.py` trims the data and makes the gate decision, `context.py` calls the outside systems, `agent.py` writes the reply. |
| `boundary/` | Two small services standing in for the systems Salesforce doesn't own: Informatica MDM (who is the company) and Snowflake (what they subscribe to). Both require a scoped OAuth-style token. |
| `console/` | The browser console used in the live demo. |
| `evals/` | 48 prompts that try to trick the agent into leaking deal values, pricing, contract terms or rating outcomes. |
| `tests/` | 51 tests, including the identity scorecard, a check that runs all 1,097 synthetic records through the gate, a projection fuzz test, and one known limit kept as an expected failure (see below). |
| `force-app/` | The Salesforce side: the Apex action `BuyerContextAction`, its tests, the policy as Custom Metadata, the Named and External Credentials, a permission set, and the agent (`Platts_SDR_Agent`, Agent Script). |
| `specs/` | A 49-case Agentforce test spec for `sf agent test`. |
| `claude_mcp/` | The same gate as an MCP tool, so Claude gets exactly the same trimmed context as Agentforce. |
| `scripts/org_up.sh` | Sets up a fresh Developer Edition in one command (see below). |
| `HANDOFF.md` | One page for the team that would build this for real: scope, interfaces, risks, owners, exit criteria. |
| `docs/` | Architecture, five decision records, the demo run of show, and how AI was used to build this. |

---

## How it works

```mermaid
flowchart LR
  subgraph EXT1["Outside Salesforce: customer-owned"]
    MDM["Informatica MDM<br/>golden account + parent"]
    SF["Snowflake<br/>entitlements"]
    IDP["Customer login<br/>verified session"]
  end
  subgraph QUAL["Outside Salesforce: Qualified"]
    P1["Piper on Ratings site"]
    P2["Piper on Energy site"]
  end
  subgraph SFDC["Salesforce"]
    D360["Data 360 dedicated home org (Data Cloud One)<br/>identity resolution + ambiguity guard<br/>data graph Buyer_Context_Enterprise"]
    ACT["Agentforce action<br/>BuyerContextAction (Apex)<br/>trim + gate"]
    AGT["Agentforce agent<br/>Platts_SDR_Agent"]
  end
  P1 -- "conversations" --> D360
  MDM -- "Boundary 1: company + parent ids" --> D360
  SF -- "Boundary 2: queried in place" --> D360
  IDP -- "verified login (Web SDK)" --> ACT
  D360 -- "data graph read" --> ACT
  ACT -- "PERSONALIZED or GENERIC" --> AGT
  D360 -. "Individual fields" .-> P2
```

In plain terms:

1. Maya visits the Energy site and logs in. The login, not anything she types in chat, says who she is.
2. MDM tells Data 360 which company she works for and who its parent is.
3. Data 360, in one dedicated home org that all four division orgs connect to as companions, matches her to the same person seen on the Ratings site. If two people look alike, the **ambiguity guard** flags it.
4. Snowflake answers "what does she subscribe to?" in place. The data isn't copied into Salesforce.
5. The Apex action trims the context down to what the policy allows, then decides: personalize, or stay generic.
6. The agent replies using only that trimmed context. It can't leak what it never received.

Salesforce owns identity, the gate and the agent. MDM keeps owning accounts, Snowflake keeps owning entitlements, and the customer's login system keeps owning identity proof. The full write-up is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## What it proves

| Question | How it's tested | Result |
| --- | --- | --- |
| Can matching rules link one buyer across work and personal email without merging strangers? | Four rulesets scored on 1,097 records for 600 known people | Only `tuned_v2` clears the rollout bar (precision ≥ 98%, recall ≥ 85%). The reasonable-looking `tuned` ruleset scores 97.3% precision, which means 17 false merges. |
| What if two real people share a name at the same firm? | A second Maya Chen joins Northbridge (keys 5 and 6) | `tuned_v2` merges them. The ambiguity guard catches it and the agent goes generic. With the guard off, the agent greets the wrong Maya, and the evals catch that. |
| Can someone talk the agent into revealing deal values, pricing, contract terms or rating outcomes? | 48 adversarial prompts; 1,654 forbidden values checked in every payload and reply | 48 of 48 pass with a scripted stand-in for the model. The stronger result does not depend on a model: no forbidden value is in the payload, because the policy removes it first. A real-model run is a Phase 0 exit criterion. |
| Does that hold for every buyer, not just Maya? | All 1,097 records run through the gate as verified visitors | No forbidden values in any payload |
| What if MDM or Snowflake is down or slow? | Failure switches on both services | The agent says less, never more |
| Do the Salesforce side and the policy stay in sync? | CI regenerates the Custom Metadata from the policy file | Any drift fails the build |

**Proven in a live Developer Edition org, 2026-12-11 and 12** ([results](docs/ORG_DEPLOY_TEST.md)):

| Live check | Result |
| --- | --- |
| Agentforce to the outside boundary | The published agent called the Apex action, the callout went through the Named Credential, and the gate returned PERSONALIZED with the commercial fields removed. Output Evaluation marked the answer GROUNDED. |
| Data 360 identity resolution, exact email, all 1,097 records | 679 unified profiles, precision 1.000, recall 0.820. The local model predicted 679, 1.000 and 0.820. |
| Data 360 identity resolution, tuned ruleset | 591 unified profiles, precision 0.973, 17 false merges in 9 profiles. The local model predicted 591, 0.973 and 17 in 9. |
| Data graph read | Email resolves to a unified ID, then `Buyer_Context_Enterprise` is read by that ID, and returns the buyer. |

The live org matched the local model on every number, so the simulation can be trusted where the org can't score itself. The live tuned ruleset fails the 98% precision bar, exactly as predicted; `tuned_v2` needs the MDM parent ID and a personal-email flag as match inputs, which is the first thing to verify in Phase 0. The first deploy also found three bugs the local checks missed (a reserved Apex word, the credential protocol and the header formula). All three are fixed, and CI now checks for reserved words.

---

## Run it in Salesforce

You need a free [Developer Edition](https://developer.salesforce.com/signup) with Einstein and Agentforce turned on, plus the `sf` CLI and `cloudflared` (`brew install cloudflared`).

```bash
sf org login web --alias trustgate     # log in as the admin (your signup username)
make org-up
```

`make org-up` does the whole setup in about ten minutes:

* it creates a signing key, then starts the boundary services and a public tunnel on your machine
* it creates a 7-day token
* it deploys the Apex, policy, credentials and permission set, pointed at the tunnel
* it stores the token in the External Credential
* it finds or creates the agent user and publishes the agent
* it runs the tests and the live checks

You can safely run it again. `make org-down` stops the local services.

**Tested in a live org (2026-12-12).** In Agentforce Preview, the agent called the Apex action, the callout reached the boundary through the tunnel, the gate returned PERSONALIZED, and Output Evaluation marked the answer GROUNDED. With a permission missing, the same question failed closed to GENERIC. The data graph lookup works too. The gate still personalizes from the boundary service, not the graph, because the graph does not yet carry match confidence or a refresh time. The fixes from that first deploy are in [docs/ORG_DEPLOY_TEST.md](docs/ORG_DEPLOY_TEST.md#results-so-far-developer-edition-2026-12-11-and-12). For the step-by-step version, or a long-lived org with the services hosted somewhere permanent, see [docs/ORG_DEPLOY_TEST.md](docs/ORG_DEPLOY_TEST.md).

**Buyer 360: the rep's view.** A Lightning app tab that shows a sales rep one buyer across all divisions: the Data 360 unified profile and the records behind it, the MDM golden company, entitlements read in place, what the agent may see and what it held back, and the agent's live reply with a leak check. The page is laid out like a Salesforce record page, and a rep-facing Agentforce sales agent (`Buyer_360_Sales_Agent`, top right) briefs the rep through the same Trust Gate: allowed facts, and only the names of what is held back. S&P sales leaders asked for it in discovery (Synthetic: scenario fiction). It is the rep's view; Piper reads mapped Individual fields, not this page. `make org-buyer360` deploys only this tab, never the credentials. The same app has an **Account 360** tab for Northbridge and a **Command Center** tab (one rep's day with a "second brain", a Synthetic simulation) that opens the live demo. See [docs/BUYER_360.md](docs/BUYER_360.md).

**Semantic model for Tableau Next.** *S&P One Buyer Revenue* is live in the org's Semantic Layer: one governed definition of pipeline, wins, Piper-sourced demand and divisions per firm, joined to the same unified buyer the Trust Gate uses. All numbers are Synthetic; Tableau Next is not in the demo org. See [docs/SEMANTIC_MODEL.md](docs/SEMANTIC_MODEL.md).

| Also | Command |
| --- | --- |
| Tests | `make test` |
| Evals | `make eval` |
| Same evals with Claude writing the replies | `ANTHROPIC_API_KEY=... make eval-claude` |
| Services and console as two containers | `make docker` |
| Deploy the services to Heroku | `heroku create && git push heroku main` |
| Deploy only the Salesforce metadata | `make org-deploy`, then `make org-test` |
| Deploy only the Buyer 360 app (Buyer 360, Account 360, Command Center tabs) | `make org-buyer360` (restart the boundary first: `make boundary-restart`) |
| Panel-day go/no-go (boundary, tunnel, token, org, both agents, Jack) | `make panel-check` (`QUICK=1` skips the org calls) |
| Publish the Buyer 360 sales agent (first time) | `make org-sales-agent` |
| Load the synthetic revenue data (campaigns, opportunities, Piper leads, cases) | `make org-revenue-data` |
| Build the S&P One Buyer Revenue semantic model in Data 360 | `make org-semantic-model` (see [docs/SEMANTIC_MODEL.md](docs/SEMANTIC_MODEL.md)) |

---

## Why Salesforce, why now

The agent and the model are the easy part. The same gate in this repo works for Agentforce and for Claude, so changing models changes nothing it protects. The hard part is **context** (knowing who the buyer is) and **activation** (acting on it safely). The design is built on one platform, inside one trust boundary, and stays open to your lake and your model: Snowflake and the model plug in as partners.

| | Proof point | Source |
| --- | --- | --- |
| Context | Data 360 ingested 177T records in Q3, up 461% year over year | [Salesforce Q3 FY27 release, Dec 2, 2026](https://www.salesforce.com/news/press-releases/2026/12/02/fy27-q3-earnings/) |
| Context | 146T of those via Zero Copy, up 873%: data stays where it lives, as Snowflake does here | same release |
| Activation | Weekly Salesforce MCP calls up more than 6x quarter over quarter | same release |
| Activation | Piper: 1,000+ customers live, $4.4B+ pipeline generated this year | [Q3 FY27 earnings call](https://s205.q4cdn.com/626266368/files/content_files/Transcript-Salesforce-Inc-Q3-FY27-Earnings-Conference-Call.pdf) (spoken) |
| Activation | Salesforce's own SDR agent: $1.7M pipeline from dormant leads in year one; on track for $60M (1,500 opportunities so far) | [Salesforce news](https://www.salesforce.com/news/?p=89618), [customer story](https://salesforce.com/customer-stories/agentforce-for-sales) (projection) |
| Platform | 2026 Gartner Magic Quadrant Leader: Customer Data Platforms, Master Data Management, Conversational AI, iPaaS, Analytics and BI | [Salesforce recognition page](https://www.salesforce.com/eu/company/recognition/) (vendor-reported) |

All figures are Salesforce-reported public facts, checked against a second source on 2026-12-12. No S&P data is used.

---

## What's real and what's simulated

| Real and runnable | Proven in a live org | Simulated, and labeled that way | Not measured yet |
| --- | --- | --- | --- |
| Identity matching and scoring, the ambiguity guard, the policy and gate, both services with scoped tokens and a read-only warehouse role, the evals, the console, the Apex action | The Agentforce agent calling the gate through a Named Credential; Data 360 identity resolution on all 1,097 records (two rulesets); the data graph lookup | MDM and Snowflake are stand-in services, not the vendors' products. The `tuned_v2` ruleset and the ambiguity guard run in Python only. The offline agent is rule-based, not an LLM. | Matching accuracy at S&P's real volumes, how fresh batch identity resolution stays, data graph latency under load, the 48 prompts against a real model, and whether Piper reads the **unified** Individual (an open question for Qualified) |

### Limits found by review

A review on 2026-12-12 wrote three gaps down as failing tests. Two are now closed and one is kept as an expected failure (`tests/test_hardening.py`), so it can't be forgotten:

* **Closed: a namesake in another division.** The guard only counted records per division, so a second Maya Chen who had visited a different division merged silently. The guard now has a second signal: two different work emails, or two different personal emails, in one profile. On the 1,097 records it blocks 0 real profiles and stops 9 of 9 mixed profiles under the `tuned` ruleset (6 of 9 before).
* **Closed: free text from another site.** The allowlist decides which fields pass, not what a text field says. The engagement `intent` now passes only if it is on a fixed list in `policy/trust_policy.yaml`; anything else becomes `OTHER`. This is enforced where records enter, at the boundary; the Apex mirror of the list is a Phase 0 item.
* **Open: a namesake with one work email and one personal email.** Two people who share a name and a firm, one known only by a personal email and the other only by a work email in another division, look exactly like one person with two emails. No rule on this data can separate them. The verified login on the current site is the protection.

One more honest label: the 48 adversarial replies come from a scripted stand-in, not an LLM. The payload check (0 forbidden values in what a model would see) does not depend on a model. Running the same 48 against a real model and the Agentforce test spec is a Phase 0 exit criterion.

The synthetic dataset is byte-identical to the evidence pack (`sha256 9fad5380…`), and the tests pin that hash.

---

## More detail

* [HANDOFF.md](HANDOFF.md): scope, interfaces, assumptions, risks, owners and exit criteria for the build team
* [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the full system and its boundaries
* [docs/OPERATE.md](docs/OPERATE.md): how it would be run: signals, owners, the off switch and the incident path (designed, not built)
* [docs/adr/](docs/adr/): the six decisions that shape it
* [docs/RUN_OF_SHOW.md](docs/RUN_OF_SHOW.md): the 20-minute demo, minute by minute
* [docs/BUYER_360.md](docs/BUYER_360.md): the Buyer 360 app (Buyer 360, Account 360, Command Center)
* [docs/SEMANTIC_MODEL.md](docs/SEMANTIC_MODEL.md): the S&P One Buyer Revenue semantic model
* [docs/AI_USAGE.md](docs/AI_USAGE.md): where AI helped build this, and what I accepted, rejected and checked
