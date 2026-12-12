# Customer architecture: what Salesforce owns, connects to, and enables

The full plan (with the reference-style diagram and the click-through walkthrough) is the panel's source of truth. This page is the part an implementation team needs next to the code.

## The system

| Zone | Component | Owns | Stays external because |
| --- | --- | --- | --- |
| Customer | Four division websites + Piper (Qualified) | The chat, qualification, meeting booking | Each division runs its own Piper and org; that operating model stays |
| Customer | Informatica MDM | Golden account, parent hierarchy, survivorship | It is already the enterprise system of record; Data 360 should consume it, not compete with it |
| Customer | Snowflake | Entitlements and usage | Large, changing, already governed there; zero-copy avoids a second copy and a sync to own |
| Customer | Identity provider (portal logins) | Who the visitor is | Authentication is not a CRM job |
| Customer | Ratings analytical systems | Rating analysis | SEC Rule 17g-5 firewall; never connected to commercial agents |
| Salesforce | Data 360 dedicated home org (Data Cloud One) | Ingestion, identity resolution, ambiguity guard, data graph, Snowflake zero-copy, audit | The one place a cross-division view can be built under one governance model; neutral, so no division org hosts another's data (ADR 0006) |
| Salesforce | Division orgs (4), Data Cloud One companions | Leads, opportunities, accounts per division | Unchanged operating model; each sees only its own data space plus `buyer_recognition` |
| Salesforce | Agentforce action + agents | The gate, projection, agent topics and guardrails | Deterministic trust logic belongs next to the agent, below the model |
| Salesforce | Slack | Human-in-the-loop routing for conflicts | Where AEs already work |
| Salesforce | Tableau Next | Enterprise pipeline sourced by agents | Phase 3 |
| Model layer | Agentforce models, Claude via MCP | Language | Any model gets the same projected payload (ADR 0005) |

## Multi-org pattern

Data Cloud One with a dedicated home org (ADR 0006). The home org ingests and unifies, and the four division orgs are companions. We didn't pick four Data 360s with sharing between them, because each instance would run its own identity resolution and no instance could recognize Maya across sites.

## Data placement

| Data | Lives in | Reaches Data 360 by | Reaches an agent? |
| --- | --- | --- | --- |
| Piper conversations, intent, qualification | Qualified → Data 360 | Qualified integration (batch identity resolution about hourly) | Intent, qualification, meeting booked, days ago |
| Account + parent | MDM | Data stream of party ids | Party id and parent name |
| Entitlements | Snowflake | Zero-copy federation | Product and status, ACTIVE only |
| Opportunities | Division orgs | CRM connector | Division, product, stage. **Never** amount, pricing, terms |
| Entitlement value, renewal date | Snowflake | Federation | **Never** |
| Ratings analytical notes | Ratings systems | Not connected | **Never** |
| Contact email | Division orgs, IdP | Data streams | No. Identity is resolved before the model; the model doesn't need it |

## Trust boundaries

1. **Identity boundary:** the visitor's identity comes from the IdP via the channel, never from chat text.
2. **Person boundary:** the ambiguity guard stops a profile that contains two people.
3. **Field boundary:** the projection removes everything not on the allowlist.
4. **Firewall boundary:** Ratings analytical data never enters the data graph, and a dedicated topic routes rating questions to humans.
5. **Org boundary:** each division's data sits in its own data space in the home org. Companions see only their own space plus `buyer_recognition`, and the Ratings space is shared only with the Ratings companion (ADR 0006).

Boundaries 1 to 4 each have a test or an eval that fails if they are crossed. Boundary 5 is org configuration, so it is checked in Phase 0 with a companion-org access test.
