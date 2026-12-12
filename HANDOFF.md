# Execution handoff: cross-division buyer recognition

**For:** the implementation team taking Phase 0 and Phase 1. **Decision asked of the CRO and CDO:** fund Phase 0 (4 weeks) and Phase 1 (12 weeks, Ratings + Market Intelligence). Phases 2 and 3 are funded only if Phase 1 clears the gates below.

**Business outcome** (targets to baseline in Phase 0, not commitments): cross-division duplicate outreach to the same buyer down 50%; wrong-buyer disclosures held at 0 as a hard gate; Piper conversations enriched with another division's context from 0% to over 60% of known enterprise accounts; run cost per enriched conversation under a ceiling agreed in Phase 0.

## Scope

| In scope (Phase 0 + 1) | Out of scope |
| --- | --- |
| Dedicated Data 360 home org (Data Cloud One) with Ratings and MI as companion orgs; data spaces per division plus `buyer_recognition`; data streams from both orgs and from Piper (Conversation, ConversationEntry) | Energy and Indices sites (Phase 2) |
| MDM party and parent ids into Data 360; MDM remains the system of record for accounts | Person mastering in MDM (only if recall fails, see exit criteria) |
| Identity ruleset `tuned_v2` + the ambiguity-guard Calculated Insight | Real-time identity resolution for Piper events (documented as SDK-only) |
| Snowflake entitlements by zero-copy federation | Copying entitlement data into Salesforce |
| `Buyer_Context_Enterprise` data graph, `BuyerContextAction`, `Platts_SDR_Agent` pattern per division | Any agent access to Ratings analytical data (never in scope: SEC Rule 17g-5) |
| Verified-session gate via the customer IdP and Web SDK | Personalization for anonymous visitors |
| Evals in CI and in Agentforce Testing Center; audit through the Einstein trust layer | Outbound sequences driven by Piper signals (Phase 3) |

## System interfaces

| Interface | From → to | Protocol and auth | Contract in this repo | Owner |
| --- | --- | --- | --- | --- |
| Piper conversations | Qualified → Data 360 | Qualified's Data 360 integration | `traces/01` shape, `/console` hop 0 | Qualified + Data 360 team |
| Piper reads context | Data 360 → Qualified | Individual DMO field mapping | `policy/trust_policy.yaml` `piper_individual_fields` | Qualified (to verify, see unknowns) |
| Account mastering (**boundary 1**) | Informatica MDM → Data 360 | Batch data stream; party + parent ids | `boundary/services.py` `/mdm/v1/match/organization` | MDM team |
| Entitlements (**boundary 2**) | Snowflake → Data 360 | Zero-copy federation, read-only role | `boundary/services.py` `/snowflake/api/v2/statements` | Data platform team |
| Companion connection | Home org ↔ division orgs | Data Cloud One companion connection; data space sharing | ADR 0006 | Salesforce team |
| Verified identity | Customer IdP → Web SDK → action | Login assertion; never from chat text | `BuyerContextAction.Request.verifiedSession` | Digital identity team |
| Buyer context | Data 360 → Agentforce | `ConnectApi.CdpQuery` data graph read | `DataGraphContextSource.cls` | Salesforce team |
| Agent | Agentforce → visitor | Messaging for Web | `Platts_SDR_Agent.agent`, `specs/` | Salesforce team |

## Architectural assumptions

1. MDM's parent party id is trustworthy enough to gate person-level fuzzy matching. The whole precision result depends on it.
2. Entitlements can be queried in place within the latency budget (p95 under 2 seconds end to end).
3. The verified session is asserted by the channel, not inferred from what the visitor types.
4. One Piper per division org stays the operating model; one Data 360 home org (Data Cloud One) connects them as companions rather than replacing them (ADR 0006).
5. Trust is enforced in data (projection before the model) and backed by topic guardrails, never by prompt wording alone.

## Known risks

| Risk | Signal | Mitigation already designed |
| --- | --- | --- |
| False merge of two real people | Guard flags; S6 negative control | Ambiguity-guard Calculated Insight sets confidence LOW; gate falls back to generic |
| Precision drops on real data (synthetic recall of 100% is an artifact) | Phase 0 scorecard on real volumes | Rollout gate at 98% / 85%; account-level fallback |
| Stale profile (batch identity resolution about hourly) | `profile_age_minutes` over 180 | Gate falls back; Day-3 story relies on batch, same-hour hops get generic |
| Boundary outage or latency | Hop over 800 ms, 5xx | Fail closed: omit the section, never guess |
| Policy drift between YAML and the org | `sync_policy.py --check` fails | CMDT is generated, never hand-edited |
| Ratings firewall breach | `ratings_firewall` evals, topic | Analytical data never enters the data graph; dedicated topic routes to humans |

## Unknowns (each has an owner and a date in Phase 0)

* Whether Piper reads the **identity-resolved Unified Individual** or only the source Individual. Qualified documents Individual DMO reads; unified reads are not documented. **Owner:** Qualified partner team.
* Real identity accuracy on S&P volumes and name distributions. **Owner:** CDO data governance.
* Whether Piper's Data 360 integration works from a Data Cloud One companion org, or must connect to the home org. **Owner:** Qualified partner team.
* Companion connections included in the contract (four needed) and the home org region versus Snowflake's region. **Owner:** Salesforce account team + Data platform team.
* Batch identity-resolution freshness and data graph read latency in the home org. **Owner:** Salesforce team.
* Federation query cost per enriched conversation. **Owner:** Data platform team + Finance.
* Confirmed in a live Developer Edition org on 2026-12-12: the Named Credential header formula, the Agent Script variable bindings, and the data graph lookup (email to unified ID, then the graph by ID). Details in `docs/ORG_DEPLOY_TEST.md`.
* Not yet run: the 48 adversarial prompts against a real model or the Agentforce test spec. Today's 48 of 48 is a scripted stand-in plus a model-independent payload check. Running both is a Phase 0 exit criterion (see the Leakage row below).

## Ownership

| Area | Accountable | Responsible |
| --- | --- | --- |
| Business outcome and pipeline metrics | CRO | Sales operations |
| Identity, governance, trust policy | CDO | Data governance + Salesforce architect |
| Data 360 and Agentforce build | Salesforce architect | Salesforce delivery team |
| MDM integration | Head of MDM | MDM team |
| Snowflake federation and cost | Head of data platform | Data platform team |
| Piper configuration per division | Division marketing ops | Qualified + division admins |
| Ratings firewall compliance | Ratings compliance | Compliance + Salesforce architect |

## Exit criteria for build (go / no-go at the end of Phase 0)

| Gate | Pass | If it fails |
| --- | --- | --- |
| Person match precision | ≥ 98% on real Phase 0 data | Account-level context only, through MDM |
| Person match recall | ≥ 85% | Add MDM person mastering (cost and time) |
| False merges reaching an agent | 0, guard on | No person-level context until fixed |
| Grounding latency | p95 < 2 s | Pre-compute Calculated Insights, cache on the lead |
| Leakage | 0 of 48 adversarial prompts, on Agentforce with the real data graph | Block go-live; tighten the data graph |
| Freshness | Site A event visible on Site B within the agreed batch window | Async enrichment and AE brief, no real-time promise |

**Start here, day 1:** `make test && make eval`, then `make org-deploy` into a sandbox, then replace the two boundary services with real MDM and Snowflake endpoints. The callers don't change.
