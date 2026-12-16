# S&P One Buyer Revenue: the semantic model behind Tableau Next

**In one line:** one governed definition of pipeline, wins, Piper-sourced demand and cross-sell,
across the four division orgs, joined to the unified buyer that identity resolution produces.
Tableau Next dashboards, metrics and Agentforce analytics questions all read from it.

**Analogy.** The DMOs are the kitchen: raw ingredients from four division orgs. The semantic
model is the menu. A sales leader (or an agent) orders "win rate by division" from the menu and
gets the same dish every time, without knowing which pots it came from. Without the menu, every
dashboard cooks its own win rate and the numbers argue with each other in the QBR.

## What is in it

| Layer | Contents | Tag |
|---|---|---|
| Data objects (9) | Account (firm), Opportunity, Campaign, Lead, Case, Account Contact, Individual, Unified Link + Unified Individual (Trust Gate Tuned ruleset) | Synthetic data, standard CRM data kit DMOs |
| Relationships (7) | Opportunity→Account, Opportunity→Campaign, Case→Account, Account Contact→Account and →Individual, Unified Link→Individual and →Unified Individual | Synthetic |
| Calculated dimensions (4) | Division, Channel, Lead division, Deal size band | Synthetic |
| Calculated measurements (10) | Open pipeline, Weighted pipeline, Won revenue, Win rate, Average deal size, Piper-sourced pipeline, Divisions per firm, Piper lead conversion rate, Open cases, Records per unified buyer | Synthetic |
| Metrics (4) | Open pipeline, Won revenue, Win rate, Piper-sourced pipeline (time = close date; filters = division, channel) | Synthetic |

```mermaid
erDiagram
  ACCOUNT ||--o{ OPPORTUNITY : "firm buys"
  CAMPAIGN ||--o{ OPPORTUNITY : "sourced (Piper site / field)"
  ACCOUNT ||--o{ CASE : raises
  ACCOUNT ||--o{ ACCOUNT_CONTACT : employs
  INDIVIDUAL ||--o{ ACCOUNT_CONTACT : "is"
  INDIVIDUAL ||--|| UNIFIED_LINK : "resolves via"
  UNIFIED_INDIVIDUAL ||--o{ UNIFIED_LINK : "one buyer"
  LEAD }o--|| CAMPAIGN : "captured by Piper"
```

## Synthetic data behind it

`trustgate/revenue_synth.py` (seed 2026) adds 8 campaigns (a Piper site and a field motion per
division), 261 opportunities over the 50 existing firms, 320 Piper-captured leads and 120 cases.
Division and channel ride in standard fields (`LeadSource` = "Piper · Energy", `Case.Type` =
"Energy"), so the standard CRM data kit maps them with no custom fields, and the model derives
Division and Channel with calculated dimensions. Northbridge Financial Group rows match Account 360:
Capital IQ Pro renewal in Negotiation, RatingsDirect in Needs Analysis (sold by MI), Platts Oil won,
Platts API trial, no Indices contract.

Headline numbers (Synthetic): open pipeline $14.8M, won $27.6M, win rate 36.5%, Piper-sourced
deals win about 42% vs 35% for field, 1.66 divisions per paying firm.

## How to talk about it (panel)

1. **Business value.** "Divisions per firm" is the One Buyer KPI: today each division org reports
   its own pipeline, so nobody can see that a firm buys Platts but not Indices. The model makes
   cross-sell depth one number with one definition.
2. **System-wide architecture.** The model sits in the Data 360 home org on DMOs fed by the four
   companion orgs. Tableau Next, Agentforce (analytics questions) and Slack read the same
   definitions. The Unified Individual objects come from the same identity resolution the Trust
   Gate relies on, so analytics and the agent agree on who the buyer is.
3. **Trust.** A semantic model belongs to one data space (Fact: the authoring API takes a
   `dataspace`). In production, Ratings commercial data stays in the Ratings data space; the
   cross-division model gets only allowlisted fields (Assumption to verify: data space filters on
   the DMOs behind the model).
4. **Handoff.** Spec in `semantic/one_buyer_revenue.yaml`, built by `make org-semantic-model`,
   data by `make org-revenue-data`. Change a definition in the YAML, rebuild, every dashboard follows.

## Sources and tags

- Fact: Tableau Semantics authoring API endpoints and entities (models, data objects, relationships,
  calculated dimensions and measurements, metric definitions; join types Auto/Left/Right/Inner/Full):
  https://developer.salesforce.com/docs/data/semantic-layer/guide/connect-api-in-depth-entities.html and
  https://developer.salesforce.com/docs/data/semantic-layer/guide/connect-api-in-depth-examples.html
- Fact: Semantic Layer is in the org's Data Cloud app (Analyze & Predict > Semantic Layer).
- Assumption (to verify): Tableau Next is licensed in production; it is not in the demo org, so the
  model is shown in the Semantic Layer UI, not in a Tableau Next workspace.
- Synthetic: every record and number above.
