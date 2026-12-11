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
| Salesforce | Data 360 home org | Ingestion, identity resolution, ambiguity guard, data graph, audit | The one place a cross-division view can be built under one governance model |
| Salesforce | Division orgs (4) | Leads, opportunities, accounts per division | Unchanged; they publish to the home org |
| Salesforce | Agentforce action + agents | The gate, projection, agent topics and guardrails | Deterministic trust logic belongs next to the agent, below the model |
| Salesforce | Slack | Human-in-the-loop routing for conflicts | Where AEs already work |
| Salesforce | Tableau Next | Enterprise pipeline sourced by agents | Phase 3 |
| Model layer | Agentforce models, Claude via MCP | Language | Any model gets the same projected payload (ADR 0005) |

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

Each boundary has a test or an eval that fails if it is crossed.
