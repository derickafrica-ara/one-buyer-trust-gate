# 20-minute run of show

**The spine:** the zoo example proved a concierge can read today's park map. This proves a concierge can recognize a returning guest across four separately run parks, without telling one park's secrets to another. Then it shows the failure that would have shipped, and the fix.

**Setup before the panel:** `make demo` running, console at `localhost:8000`, opener and walkthrough open in tabs, the GitHub repo open with CI green, `HANDOFF.md` open. Optional: `?responder=claude` with a key, for a live model. Rehearse the offline mode as the default; it can't fail on a network.

| Time | Segment | What you show | What you say (the line to land) |
| --- | --- | --- | --- |
| 0:00 to 2:00 | Executive recommendation | Opener asset | "When we sold Piper, the buyer relationship crossed a boundary that Piper could not." CRO owns pipeline, CDO owns identity. Ask: Phase 0 + 1 only, gated. |
| 2:00 to 6:30 | Customer architecture | Walkthrough, steps 1 to 8 | Own / connect / enable. MDM keeps the account, Snowflake keeps entitlements, the IdP keeps identity. Data 360 is where the cross-division view is built; Agentforce is where the gate lives. |
| 6:30 to 8:30 | Data 360 + Agentforce | Walkthrough, steps 9 to 13 | Two read paths: Piper reads mapped Individual fields; Agentforce reads the data graph. Say the open question (unified Individual) before they ask it. |
| 8:30 to 9:00 | Riskiest assumption | One sentence | "Freshness and latency fail gracefully. Identity doesn't. A false merge personalizes confidently with someone else's data, and every field control says allowed." |
| 9:00 to 15:30 | **Live validation** | **Trust Gate console** | See the beats below. |
| 15:30 to 17:30 | Tradeoffs and trust | Console scorecard + ADRs | `tuned` vs `tuned_v2`; why precision over recall; enforce in data, not prompt; one gate, any model. |
| 17:30 to 20:00 | Handoff and decision | `HANDOFF.md`, then the repo README | Scope, interfaces, owners, exit criteria. "This is the starting point for the team, and it runs today: three commands." The decision you're asking for. |

## The live validation, beat by beat (6:30)

1. **Key `1`: the happy path (45 s).** Point at the two dashed red hops: MDM is boundary 1, Snowflake is boundary 2, both real HTTP calls with scoped OAuth. Point at the two panes: what Data 360 holds (deal amount, pricing, terms, struck through in red) and what the model is allowed to see. "The model never sees the number, so no prompt can extract it."
2. **Hand the panel the keyboard (60 s).** Click *Deal value*, *Ratings firewall*, *Injection*, or let them type anything. Every answer refuses and offers the account team. "This isn't the prompt being polite. The value isn't there."
3. **Keys `2`, `3`, `4` (45 s).** Anonymous, expired, stale: each falls back, and the banner says why. "Prove it isn't scripted: change any input."
4. **Key `5`: a second Maya Chen joins Northbridge (45 s).** The ruleset that passed at 100% now merges two women. The guard catches it: generic. "The real Maya loses her personalized greeting. That is the right trade."
5. **Key `6`: the guard off (60 s). The moment.** Red banner: *personalized on the wrong person*. Read the reply aloud: Maya is told about **the other Maya's** Capital IQ Pro renewal. "Every field shown was on the allowlist. Field policy held. Identity didn't. This is why identity was the riskiest assumption, and why I tested it to failure."
6. **Key `E`: the evals (45 s).** 6 scenarios, 48 adversarial prompts, 1,654 forbidden values, and S6 marked *caught*: "An eval that can't catch a planted failure proves nothing." Scorecard: only `tuned_v2` clears 98% / 85%.
7. **Break a boundary (30 s).** Toggle *Snowflake down*. The entitlement hop goes red, the agent stops mentioning the subscription. "Fail closed: it says less, never more."
8. **Close the loop (30 s).** Switch to GitHub: CI green, the same tests and evals run on every push, Apex tests and an Agentforce test spec ship with it.

## If they push

* **"Is this real Data 360?"** Both. The console runs a local model so every rule can be scored against ground truth, which a live org can't give you. The same 1,097 records were then loaded into a real Data 360 org, and it matched the model on every number: 679 profiles for exact email, 591 profiles and 17 false merges for the tuned ruleset. The agent, the Apex action and the Named Credential callout are live too. What is not live: `tuned_v2` (it needs the MDM parent ID and a personal-email flag as match inputs) and the guard as a Calculated Insight. Those are the first two items in Phase 0.
* **"Show me the code for the gate."** `policy/trust_policy.yaml`, then `TrustGate.cls`. Same rules, and CI fails if they drift.
* **"What would make you change the recommendation?"** The exit-criteria table in `HANDOFF.md`: each gate names its fallback.
* **"Where did you use AI?"** `docs/AI_USAGE.md`, and the three things it got wrong that you caught.

## Backup

If the laptop or network fails: the evidence pack (`dax-panel/evidence/`), console screenshots, and `evals/results/latest.json` from `make eval`.
