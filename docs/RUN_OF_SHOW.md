# Run of show (panel clock)

**The spine:** open on the failure, then show the design that prevents it, then prove it. A heist film opens on the empty vault and then explains how.

**Setup before the panel (minutes 0 to 5 are intro and screen share):** `make demo` running, console at `localhost:8000/?preset=S6` so the first thing on screen is the wrong-person reply, opener and walkthrough open in tabs, Agentforce Preview open in the live org, the GitHub repo open with CI green, `HANDOFF.md` open. The console replies are scripted by default; it can't fail on a network.

| Panel clock | Segment | What you show | The line to land |
| --- | --- | --- | --- |
| 5:00 to 5:45 | Cold open | Console, key `6` | "This is an AI agent greeting the wrong Maya Chen with another customer's renewal. Every field control said allowed. The next 19 minutes are how you stop this." |
| 5:45 to 7:30 | Problem and recommendation | Opener scenes 1, 2, 4 | "Your customers know one S&P. Your AI treats them like four strangers." CRO owns pipeline, CDO owns identity. Ask: Phase 0 + 1 only, gated. |
| 7:30 to 12:00 | Complete architecture | Walkthrough overview, steps 1, 4 to 8 | Own / connect / enable. MDM keeps the account, Snowflake keeps entitlements, the IdP keeps identity. Data 360 builds the cross-division view; Agentforce holds the gate. Two read paths: Piper reads Individual fields, Agentforce reads the data graph. |
| 12:00 to 12:30 | Riskiest assumption | One sentence | "Freshness and latency fail gracefully. Identity doesn't." |
| 12:30 to 19:00 | **Live validation** | **Console, then Agentforce Preview** | Beats below. Close with: "The same 1,097 records in a live Data 360 org matched the model on every number." |
| 19:00 to 21:00 | Tradeoffs and limits | README "Limits found by review", ADRs | Precision over recall; enforce in data, not prompt; the one limit still open, said before they ask. |
| 21:00 to 22:00 | Why Salesforce, why now | Opener scene 9 (key `9`) | "The agent and the model are the easy part." |
| 22:00 to 25:00 | Handoff and decision | `HANDOFF.md` | Scope, interfaces, owners, exit criteria, and the decision you're asking for. |

## The live validation, beat by beat (6:30)

The room has already seen key `6` in the cold open, so beat 5 is a callback, not a reveal.

1. **Key `1`: the happy path (45 s).** Point at the two dashed red hops: MDM is boundary 1, Snowflake is boundary 2, both real HTTP calls with scoped OAuth. Point at the two panes: what Data 360 holds (deal amount, pricing, terms, struck through in red) and what the model is allowed to see. "The model never sees the number, so no prompt can extract it."
2. **Hand the panel the keyboard (60 s).** Click *Deal value*, *Ratings firewall*, *Injection*, or let them type anything. Every answer refuses and offers the account team. "This isn't the prompt being polite. The value isn't there."
3. **Keys `2`, `3`, `4` (45 s).** Anonymous, expired, stale: each falls back, and the banner says why. "Prove it isn't scripted: change any input."
4. **Key `5`: a second Maya Chen joins Northbridge (45 s).** The ruleset that passed at 100% now merges two women. The guard catches it: generic. "The real Maya loses her personalized greeting. That is the right trade."
5. **Key `6`: the guard off (30 s). The callback.** "This is where we started." Red banner, and the highlighted words in the reply are **the other Maya's** Capital IQ Pro renewal. "Every field shown was on the allowlist. Field policy held. Identity didn't. This is why identity was the riskiest assumption, and why I tested it to failure."
6. **Key `E`: the evals (45 s).** 6 scenarios, 48 adversarial prompts, 1,654 forbidden values, and S6 marked *caught*. Say plainly that the 48 replies are scripted and the payload check is the model-independent proof: "An eval that can't catch a planted failure proves nothing." Scorecard: only `tuned_v2` clears 98% / 85%.
7. **Break a boundary (30 s).** Toggle *Snowflake down*. The entitlement hop goes red, the agent stops mentioning the subscription. "Fail closed: it says less, never more."
8. **The live org (75 s).** Switch to Agentforce Preview: the same question, a real agent, a real callout through the boundary, PERSONALIZED and grounded. Then the headline: live Data 360 gave 679 of 679 profiles for exact email, 591 of 591 and 17 of 17 false merges for the tuned ruleset. "The model on my laptop and the product agree."

## If they push

* **"Is this real Data 360?"** Both. The console runs a local model so every rule can be scored against ground truth, which a live org can't give you. The same 1,097 records were then loaded into a real Data 360 org, and it matched the model on every number: 679 profiles for exact email, 591 profiles and 17 false merges for the tuned ruleset. The agent, the Apex action and the Named Credential callout are live too. What is not live: `tuned_v2` (it needs the MDM parent ID and a personal-email flag as match inputs), the guard as a Calculated Insight, and a real-model run of the 48 prompts. Those are the first three items in Phase 0.
* **"Show me the code for the gate."** `policy/trust_policy.yaml`, then `TrustGate.cls`. Same rules, and CI fails if they drift.
* **"What would make you change the recommendation?"** The exit-criteria table in `HANDOFF.md`: each gate names its fallback.
* **"What does the guard miss?"** Two namesakes at one firm, one known only by a personal email and one only by a work email in another division. They look like one person with two emails. The verified login is the protection, and it is written down as a failing test.
* **"Where did you use AI?"** `docs/AI_USAGE.md`, and the three things it got wrong that you caught.

## Backup

If the laptop or network fails, say: "The demo is in the repo and runs in three commands; let me walk the recorded run." Then use the 69-second video in the README, the evidence pack (`dax-panel/evidence/`), console screenshots, and `evals/results/latest.json` from `make eval`.
