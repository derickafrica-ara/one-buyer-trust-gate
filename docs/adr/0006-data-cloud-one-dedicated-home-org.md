# ADR 0006: Data Cloud One with a dedicated home org

**Status:** accepted · **Date:** 2026-12-12

## Context
S&P runs four division orgs: Ratings, Market Intelligence, Energy and Dow Jones Indices. Each could run its own Data 360, or all four could share one. The riskiest assumption (ADR 0001) is recognizing one buyer across division sites. That needs one identity resolution over every division's data.

Salesforce documents two multi-org patterns ([Data 360 provisioning decision guide](https://architect.salesforce.com/decision-guides/data-360-provisioning), [Data 360 architecture guide](https://architect.salesforce.com/docs/architect/fundamentals/guide/data-360-architecture.html)):

* **Data Cloud One.** One home org ingests, harmonizes and unifies. Other orgs join as companions and see only the data spaces shared with them. Companions can't ingest or unify. *(Fact)*
* **Data 360 to Data 360 sharing.** Each org keeps its own Data 360 and shares specific objects by reference. Each instance runs its own identity resolution, so unified profiles don't span instances, and governance tags aren't shared. The guide calls it "a federation strategy" and says it is not a replacement for Data Cloud One. *(Fact)*

The guide's default is to reuse an existing major org as home. It says to create a new home org only when long-term governance or compliance requires it. *(Fact)*

## Decision
Use Data Cloud One with a **dedicated home org**, separate from all four division orgs. The four division orgs connect as **companion orgs**.

* One data space per division, plus one shared `buyer_recognition` data space that holds only the allowlisted fields in `policy/trust_policy.yaml`.
* Each companion is shared its own division space and `buyer_recognition`. The Ratings space is shared only with the Ratings companion.
* Identity resolution, the ambiguity guard, the `Buyer_Context_Enterprise` data graph and the Snowflake zero-copy connection all live in the home org.

We create a new home org because of the Ratings firewall (SEC Rule 17g-5). If Ratings' CRM org hosted every division's data, the firewall would depend on admin discipline inside that org. A neutral home org, run by the enterprise data team, keeps the firewall at the org boundary.

## Consequences
* One unified profile for Maya across all four sites, under one governance model. *(Fact: what the pattern provides)*
* Data spaces add a second firewall layer behind the trust gate. They don't replace it: the gate and projection (ADR 0004) still decide what an agent sees.
* Credits bill to the home org, with usage broken down by companion, which gives a division chargeback. *(Fact)*
* Costs one extra org, its licensing and a longer setup in Phase 0. *(Fact: trade-off named in the guide)*
* If a division org already has its own Data 360, Salesforce documents converting a home org into a companion org. *(Fact: help topic exists; effort to verify)*
* Home-to-home sharing remains the fallback if residency ever forces a second regional instance, for example EU data that must stay in the EU. That is the changed-constraint answer.

## To verify in Phase 0 (Assumptions)
* Piper's Data 360 integration works from a companion org. If not, Qualified connects to the home org directly.
* How many companion connections the contract includes. A 2024 Salesforce admin blog mentioned three free connections, and this design needs four.
* The home org's region matches Snowflake's, because Zero Copy and Private Connect support depend on region. *(Region rule is Fact; S&P's Snowflake region is an Assumption.)*
* Data graph and retriever behavior when read from a companion org. Today's design reads them in the home org.
