# Run of show (panel clock)

**The spine:** four sections, in the order the panel brief asks for: the customer problem, the recommendation, the complete architecture, then focused validation and handoff. Each section opens with its own title screen. A doctor's visit runs the same way: symptoms and cost, treatment, how it works, test results and care plan.

**Setup before the panel (minutes 0 to 5 are intro and screen share):** opener on scene 1 with the Panel cut on (key `P`), walkthrough in the next tab, `make demo` running with the console at `localhost:8000`, the GitHub repo open with CI green, `HANDOFF.md` open. Agentforce Preview stays open in the live org for the deep dive. The console replies are scripted by default; it can't fail on a network.

| Panel clock | Section | What you show | The one line to land |
| --- | --- | --- | --- |
| 5:00 to 7:30 | **1 of 4: The customer problem** | Opener keys `1` and `2`: the problem slide, then Maya's week | "S&P is paying to re-introduce itself to customers it already has." About $6M to $15M of Piper-sourced pipeline a year is treated as cold (Assumption, a working estimate to replace in Phase 0). |
| 7:30 to 11:30 | **2 of 4: The recommendation** | Opener keys `3`, `5`, `8`, `9`, `0`: recommendation, what good looks like, outcomes, why now, the ask | "Give every S&P website the same view of the same customer, and let each division keep its org." Ask: Phase 0 + Phase 1 only, gated. |
| 11:30 to 17:00 | **3 of 4: The complete architecture** | Walkthrough overview, steps 1, 4 to 8 | "Salesforce owns identity and what agents may see. Everything else stays where it lives." Two read paths: Piper reads Individual fields, Agentforce reads the data graph. |
| 17:00 to 19:00 | **4 of 4: Focused validation and handoff** | Walkthrough step 14 | "Freshness and latency fail gracefully. Identity doesn't. So that is what I tested until it broke." |
| 19:00 to 21:30 | One live proof | Console keys `1`, `5`, `6` | Beats below. "That is the mistake the gate exists to stop." |
| 21:30 to 25:00 | Limits and handoff | README "Limits found by review", then `HANDOFF.md` | The one limit still open, said before they ask. Then scope, owners, exit criteria, and how AI tools were used. |

## The live proof in section 4 (2:30)

1. **Key `1`: the happy path (60 s).** Point at the two dashed red hops: MDM is boundary 1, Snowflake is boundary 2, both real HTTP calls with scoped OAuth. Point at the two panes: what Data 360 holds (deal amount, pricing, terms, struck through in red) and what the model is allowed to see. "The model never sees the number, so no prompt can extract it."
2. **Key `5`: a second Maya Chen joins Northbridge (45 s).** The ruleset that passed at 100% now merges two women. The guard catches it: generic. "The real Maya loses her personalized greeting. That is the right trade."
3. **Key `6`: the guard off (45 s).** Red banner, and the highlighted words in the reply are **the other Maya's** Capital IQ Pro renewal. "Every field shown was on the allowlist. Field policy held. Identity didn't. This is why identity was the riskiest assumption."

## The deep dive (minutes 25 to 45): the full Trust Gate tour

Use these when the panel asks, in any order.

* **Hand the panel the keyboard.** Click *Deal value*, *Ratings firewall*, *Injection*, or let them type anything. Every answer refuses and offers the account team. "This isn't the prompt being polite. The value isn't there."
* **Keys `2`, `3`, `4`.** Anonymous, expired, stale: each falls back, and the banner says why. "Prove it isn't scripted: change any input."
* **Key `E`: the evals.** 6 scenarios, 48 adversarial prompts, 1,654 forbidden values, and S6 marked *caught*. Say plainly that the 48 replies are scripted and the payload check is the model-independent proof. Scorecard: only `tuned_v2` clears 98% / 85%.
* **Break a boundary.** Toggle *Snowflake down*. The entitlement hop goes red, the agent stops mentioning the subscription. "Fail closed: it says less, never more."
* **The live org.** Agentforce Preview: the same question, a real agent, a real callout through the boundary, PERSONALIZED and grounded. Live Data 360 gave 679 of 679 profiles for exact email, 591 of 591 and 17 of 17 false merges for the tuned ruleset. "The model on my laptop and the product agree."

## If they push

* **"Is this real Data 360?"** Both. The console runs a local model so every rule can be scored against ground truth, which a live org can't give you. The same 1,097 records were then loaded into a real Data 360 org, and it matched the model on every number: 679 profiles for exact email, 591 profiles and 17 false merges for the tuned ruleset. The agent, the Apex action and the Named Credential callout are live too. What is not live: `tuned_v2` (it needs the MDM parent ID and a personal-email flag as match inputs), the guard as a Calculated Insight, and a real-model run of the 48 prompts. Those are the first three items in Phase 0.
* **"Show me the code for the gate."** `policy/trust_policy.yaml`, then `TrustGate.cls`. Same rules, and CI fails if they drift.
* **"What would make you change the recommendation?"** The exit-criteria table in `HANDOFF.md`: each gate names its fallback.
* **"What does the guard miss?"** Two namesakes at one firm, one known only by a personal email and one only by a work email in another division. They look like one person with two emails. The verified login is the protection, and it is written down as a failing test.
* **"Where did you use AI?"** `docs/AI_USAGE.md`, and the three things it got wrong that you caught.

## Backup

If the laptop or network fails, say: "The demo is in the repo and runs in three commands; let me walk the recorded run." Then use the 69-second video in the README, the evidence pack (`dax-panel/evidence/`), console screenshots, and `evals/results/latest.json` from `make eval`.
