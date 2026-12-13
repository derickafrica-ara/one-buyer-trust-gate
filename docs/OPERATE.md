# Operating the Trust Gate (designed, not built)

The run-phase companion to [HANDOFF.md](../HANDOFF.md). It answers the question a build plan doesn't: who watches this, and what happens when it goes wrong?

Everything in this section is a design for the run phase. None of it is running in the demo org. Thresholds are starting targets (Assumptions) to confirm in Phase 0.

**What to watch**

| Signal | Threshold | Alert goes to | Owner |
| --- | --- | --- | --- |
| Person match precision, on a weekly labeled sample | Below 98% | Data governance | CDO |
| Profiles the ambiguity guard sets to LOW | Doubles week over week | Data governance | CDO |
| Share of verified visitors who get GENERIC | Moves more than 10 points in a week | Salesforce delivery team | Salesforce architect |
| Boundary hops (MDM, Snowflake) | p95 over 800 ms, or 5xx over 1% | MDM team, Data platform team | Heads of MDM and data platform |
| Profile age at the gate | Over 180 minutes | Salesforce delivery team | Salesforce architect |
| Leak evals (CI and Testing Center) | Any failure | Blocks the deploy | Salesforce architect |
| Federated query cost | Over the ceiling agreed in Phase 0 | Data platform team + Finance | Head of data platform |
| Agent escalation and false-routing rate | Weekly review | Sales operations | CRO |

**Where the signals come from.** The gate returns its decision and its reasons on every call (`BuyerContextAction.Response.reasons`). Today nothing stores them. Phase 0 picks the store: Agentforce session tracing if it captures action outputs (Assumption, to verify), otherwise a Platform Event written by the action. Dashboards sit in Tableau Next (Phase 1).

**Off switch.** One flag on `Trust_Gate_Setting__mdt` that makes every agent GENERIC in one deploy. The setting record exists; the flag is a Phase 0 build item.

**If a wrong-buyer disclosure is reported**

1. Flip the off switch. Owner: Salesforce architect, within 15 minutes of the report.
2. Quarantine the unified profile. Owner: Data governance.
3. Tell Ratings compliance and the privacy office if Ratings or EU data is involved.
4. Add the case as a failing test before personalization is switched back on.
5. The CDO signs the re-enable.

**Run-phase owners**

| Job | Owner |
| --- | --- |
| On call for the gate, the action and the agents | Salesforce delivery team |
| Approves any change to `policy/trust_policy.yaml` | CDO data governance; Ratings compliance as well for anything that touches Ratings. A CODEOWNERS file enforces it (Phase 0) |
| Weekly review of the signals above | Sales operations chairs; data governance attends |
| Go or no-go at the end of Phase 0 | CRO and CDO sign together |
