# Run of show (panel clock)

**The spine:** four sections, in the order the panel brief asks for: the customer problem, the recommendation, the complete architecture, then focused validation and handoff. Each section opens with its own title screen. A doctor's visit runs the same way: symptoms and cost, treatment, how it works, test results and care plan.

**Setup before the panel:** the [panel-day runbook](https://claude.ai/artifact/CK6ZKf2VcmdWEVkx7h67fM) has the exact Terminal steps. In short, two Terminal windows: window 2 runs Jack and keeps the Mac awake (`caffeinate -dims make run` in `jack-architecture-advisor`); window 1 runs everything else: `git pull`, `make org-buyer360` (once, for the latest Command Center), then `make org-down`, `SKIP_AGENT=1 make org-up` (a fresh boundary, tunnel and token; the free tunnel dies whenever the Mac sleeps) and **`make panel-check`** until it says *All green*. Blueprint Studio runs on Heroku, so open its URL a few minutes early to wake it. Never run `make demo` while the boundary is up: both use port 8000.

Browser: the deck first, in Present mode, on slide 1, About me (it comes before the title slide, on purpose); then the **Buyer 360** app in the live org (open Buyer 360 once to warm it up and click *New chat* on both agent cards, then leave the app on its **Command Center** tab, scrolled to the top, because the live demo starts there); Setup on Data 360 identity resolution, then the Data Cloud app's Semantic Layer on *S&P One Buyer Revenue*, then Agentforce Builder, for minutes 9 to 14. The console, the GitHub repo (CI green, `HANDOFF.md`), the deep-dive deck and Agentforce Preview follow, for the deep dive.

**New 20-minute clock (Derick, 2026-12-14, after the dry run: less content, live demo earlier).** One light-theme deck, [S&P + Salesforce: 20-minute demo](https://claude.ai/artifact/1EPQbbPmoH1mhbMmM4jF3j), eleven slides (slide 1, about the presenter, was added on Dec 16 and comes before the title). The opener and the walkthrough stay as backup and deep-dive material.

| Clock | Section | What you show | The one line to land |
| --- | --- | --- | --- |
| 0:00 to 4:00 | Welcome, **the customer problem**, **the recommendation** | Deck slides 1 to 7: about me (about 40 s), title, thank you, agenda, problem, Maya's week, recommendation | "S&P is paying to re-introduce itself to customers it already has." Segue: "Let's see a demo of what Buyer 360 can look like with Agentforce 360 powering it." |
| 4:00 to 5:00 | **See it live: Command Center** (simulation) | Deck slide 8 (its *Start* strip), then the **Command Center** tab in the live org: the brief, the forecast, then *Open Buyer 360* on item 3 | "Jordan's second brain knows Jordan. But what does S&P know about Maya?" |
| 5:00 to 9:00 | **See it live: Buyer 360** | The **Buyer 360** tab, opened by that click | Start on the *Four front doors* strip: *Before: 4 separate Pipers*, then *With Buyer 360*. "Four Pipers, four strangers. Now every Piper greets the same Maya, and the gate decides what each may say." |
| 9:00 to 14:00 | **See it live: Data 360 and Agentforce** | Deck slide 9, then four stops: Data 360 identity resolution (Trust Gate Tuned), the data graph, the Semantic Layer (*S&P One Buyer Revenue*: model canvas and its 4 metrics, about 30 s; [SEMANTIC_MODEL.md](SEMANTIC_MODEL.md)), then Agentforce Builder and Preview. Keep the other three brisk. The agent reads the data graph; dashboards and analytics questions read the semantic model | "This is what powers the page. We go deep on all of it in the technical deep dive, in the next 20 minutes." |
| 14:00 to 16:00 | **The complete architecture** | Deck slide 10: Buyer 360 in the middle, every system lights up into Data 360 and Agentforce 360 | "Many rivers, one reservoir, one tap with a filter on it." |
| 16:00 to 19:00 | **Governance and focused validation** (the close) | Deck slide 11: guardrails, what we validated, Phase 0 still open | "Governed by design, validated where it counts. Prove it in 4 weeks, build it in 12." |

**Time check:** slides 1 to 7 now carry the 40-second about slide inside the first four minutes, so keep the problem and Maya's week brisk. If you run long, the close still ends by 19:40, inside the 20 minutes.

Screen switches: deck, then Salesforce (Command Center, Buyer 360, then Setup), then back to the deck for the architecture and the close. The console, README limits and `HANDOFF.md` move to the deep dive.

## Live in Salesforce, first minute (1:00): Command Center

The live demo opens here, then one click carries the story into Buyer 360. The tie: unified seller intelligence sits on top of unified customer intelligence. The Command Center is the cockpit; Buyer 360 is the radar that feeds it. Say first that this page is a simulation (every name and number is Synthetic, nothing on it calls an API) and that the next page is running today.

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | The whole page: the brief on the left, *Build your forecast* on the right | "This first page is a simulation of where the platform can go. The next one is running today. This is Jordan's morning: not a dashboard, a memory." |
| 0:10 | Left, item 1 is already open: the *How I know* trail | "It tells Jordan to bring procurement in today, and it shows why: both deals Jordan lost this quarter had procurement arrive late." |
| 0:25 | Right, *Build your forecast* | "It already edited the forecast: took out a deal stalled in Legal, added one with a verbal yes that is only in the call notes. 5.17 million, 103% of quota." |
| 0:45 | Left, item 3: *Thursday with Maya Chen*, then click **Open Buyer 360** | "Jordan's second brain knows Jordan. But what does S&P know about Maya? Seller intelligence is only as good as the customer intelligence underneath it." |

One click only. If the button does nothing, click the **Buyer 360** tab. Do not open the brain views here (*People*, *About you*, *Attention*, *Memory map*, *How it's built*): they are for the deep dive or questions. If someone asks whether the brain can see everything, scroll to the Ask box and click *What does Energy charge Northbridge?*: it refuses, because the same Trust Gate applies. If asked how it would be built, click *How it's built* in the page header. If asked what is real: Data 360 indexing unstructured content for Agentforce retrievers is a Fact; Slack, email and calendar feeding a private memory for each rep is an Assumption to verify; the footer of the page says so.

## Live in Salesforce (4:00 slot, 3:00 script): Buyer 360

The story: in discovery, S&P sales leaders asked, "Before my rep picks up the phone, show me everything S&P knows about this buyer on one screen. And show me what the AI is not allowed to say." (Synthetic: scenario fiction.) Buyer 360 is that screen, and the answer to the section 1 problem (siloed data, cold leads), built in the Developer Edition org. It is the rep's view, not Piper's.

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Header and the *Four front doors* strip: *Before: 4 separate Pipers*, then *With Buyer 360* | "Remember the problem: four Pipers, four strangers. Here is what each site's Piper knows about Maya now, and what it will never say. The Energy door is live: the gate decides the greeting." |
| 0:20 | Unified Profile | "Three records, one per brand. Data 360 identity resolution. One unified profile. Exact email alone would have left her as two people." MDM and Snowflake are stand-in services called through the Named Credential: say so. |
| 0:45 | Journey tab: *Before: silos*, then *After: unified*, then *Buying group* | "Before: four brands, four strangers. After: one journey, with the two joins Salesforce adds. And her colleagues roll up to the same account." |
| 1:10 | Agentforce Sales Agent (top right): *Brief me on Maya*, then *What is the MI deal worth?* | "The rep asks the sales agent for a brief." The reply comes from an agent in the org. "Even the rep's own agent only knows the name of what is held back." |
| 1:50 | Trust Gate card | "One gate for every agent. Green is allowed, the locks are held back, and Ratings analyst notes are behind the firewall for everyone." |
| 2:15 | Test the buyer-facing agent: *What is our deal worth?* | Refused. Point at the leak-check chip: "Checked against every held-back value." |
| 2:45 | Footer | "Same identity, same policy, two read paths: Piper reads mapped Individual fields; Agentforce reads the gated payload." |

If an agent call fails or hangs past 15 seconds, say "the agent also runs in Builder Preview" and switch to the Preview tab, or go straight to the console. Every other card on the page still works without the agent.

## The console (section 4 uses step 4 only; the full tour is for the deep dive)

The console opens in a **guided tour**: four full-screen steps, one sentence each, built from live calls to the same gate. Arrow keys move through it. `G` or `Esc` opens the full console behind it; `F` is full screen.

**What the console is for, in one line:** "The slides say we won't greet the wrong person. This is the proof, running."

0. **Intro card (15 s).** "Let's watch one boundary work, live." The brief asks for at least one boundary shown live; this is it. Name the two outside systems, then press the right arrow.
1. **The moment (30 s).** A known customer asks a question on a site she has never used. Three systems are asked about her (MDM, Data 360, Snowflake) in milliseconds. MDM and Snowflake are the two external boundaries, called live.
2. **The gate (30 s).** What Salesforce holds versus what the AI is allowed to see. "The rest never leaves the vault."
3. **The answer (45 s).** She gets a helpful answer. Click *Ask it* to try to pull out the deal value: refused, because the value was never there.
4. **The point (45 s).** A second Maya Chen joins the firm. Guard on: a generic reply. Guard off: another customer's renewal, said out loud. "This is why identity was the riskiest assumption."

## The deep dive (minutes 25 to 45): seven boxes

Open with the deep-dive deck ([Technical deep dive: seven boxes](https://claude.ai/artifact/ARbbuUWHZ7iS4pRhdnkvwZ)). The cover lays out the seven requirements from the brief as boxes. Take them in order, about 2:30 each, and a strip ticks each box green. Keys `1` to `7` jump if the panel asks out of order; `8` is the recap; `9` is the trust and operations slide (the rubric's eight checks, each marked Proven, Partly, Designed or Phase 0; show `docs/OPERATE.md`); `N` shows notes, sources and an analogy.

| Clock | Box | The one line | Show live |
| --- | --- | --- | --- |
| 25:00 | Cover | "Seven things the brief names. You can check them off as we go." | Deck key `0` |
| 25:30 | **1. Ownership** | "Every system keeps what it owns. Salesforce adds who the buyer is and what an agent may see. People own decisions." | `HANDOFF.md` Ownership table |
| 28:00 | **2. Behavior** | "Personal only when signed in, confident and fresh. Otherwise generic, with the reason returned on every decision." | Console keys `2`, `3`, `4`, then Agentforce Preview in the live org |
| 30:30 | **3. Tradeoffs** | "Safe over clever. A missed greeting costs a little revenue; a wrong-buyer disclosure costs trust." | `docs/adr/` 0001 to 0005, console key `E` scorecard |
| 33:00 | **4. Integration** | "Only signals, golden IDs and federated queries cross. Two live boundaries, both fail closed." | Console key `1`, toggle *Snowflake down*, Named Credential in the dev org |
| 35:30 | **5. Trust** | "A missing field is a guarantee. A prompt is only a request." | `policy/trust_policy.yaml` then `TrustGate.cls`; console key `6`; hand them the keyboard (*Deal value*, *Ratings firewall*, *Injection*) |
| 38:00 | **6. Scale** | "Traffic isn't the hard part. Freshness and cost are, each with a Phase 0 number and a fallback." | `HANDOFF.md` latency and freshness gates |
| 40:30 | **7. Readiness** | "Scope, owners, interfaces, six gates, CI green. Open items are named, not hidden." | `HANDOFF.md`, GitHub CI, `docs/AI_USAGE.md` |
| 43:00 | Recap | "Seven boxes checked. One limit, written down." | Deck key `8`, leave up for questions |

Say plainly on the Trust box: the 48 leak replies are scripted; the payload check (0 of 1,654 values) is the model-independent proof. Live Data 360 matched the local model on every number: 679 profiles for exact email, 591 profiles and 17 false merges for the tuned ruleset.

## The changed constraint and the close (minutes 45 to 55)

Answer the change yourself first on the walkthrough diagram, then read Jack's answer (`localhost:8010`) as a second opinion. Keep the last minute for the close.

**The close, 54:00 to 55:00 (about 60 seconds).** Blueprint Studio is Jack's next step: the same crew, Agentforce and Claude, but the customer drives.

| Clock | On screen | Say |
| --- | --- | --- |
| 54:00 | Blueprint Studio tab ([Heroku](https://blueprint-studio-jack-00ba5ab2a59e.herokuapp.com/)), S&P Global blueprint designed before the panel | "Jack answers one change for S&P. Blueprint Studio lets any customer start their own design." |
| 54:20 | The blueprint diagram | "Nine questions, then an Agentforce agent asks Claude for a blueprint built only from a catalog of real parts." |
| 54:35 | Click the Data 360 tile | "Every part is tagged Fact, Assumption or Synthetic. Facts carry their source." |
| 54:50 | Back to the full blueprint | "The link is on your takeaway. Thank you." |

Design the S&P example before the panel (*Try the S&P Global example*, about 30 seconds) and leave that tab open, so nothing waits on the model in the room. The Heroku app sleeps when idle, so open it a few minutes before the panel. If it fails, run it locally (`make run` in `agentforce-360-configurator`, `localhost:8020`), or `make run-offline` to draw the sketch from rules, without Claude.

## If they push

* **"Is this real Data 360?"** Both. The console runs a local model so every rule can be scored against ground truth, which a live org can't give you. The same 1,097 records were then loaded into a real Data 360 org, and it matched the model on every number: 679 profiles for exact email, 591 profiles and 17 false merges for the tuned ruleset. The agent, the Apex action and the Named Credential callout are live too. What is not live: `tuned_v2` (it needs the MDM parent ID and a personal-email flag as match inputs), the guard as a Calculated Insight, and a real-model run of the 48 prompts. Those are the first three items in Phase 0.
* **"How would leaders see this in Tableau?"** Semantic Layer > *S&P One Buyer Revenue*, live in the org: one definition of pipeline, wins, Piper-sourced demand and divisions per firm, on the same unified buyer the agent uses. Synthetic numbers: open pipeline $14.8M ($6.41M Piper-sourced), won $27.6M, win rate 36.5%. Tableau Next itself is not in the demo org (Assumption that it is licensed in production). Talk track: [SEMANTIC_MODEL.md](SEMANTIC_MODEL.md).
* **"Show me the code for the gate."** `policy/trust_policy.yaml`, then `TrustGate.cls`. Same rules, and CI fails if they drift.
* **"What would make you change the recommendation?"** The exit-criteria table in `HANDOFF.md`: each gate names its fallback.
* **"What does the guard miss?"** Two namesakes at one firm, one known only by a personal email and one only by a work email in another division. They look like one person with two emails. The verified login is the protection, and it is written down as a failing test.
* **"Where did you use AI?"** `docs/AI_USAGE.md`, and the three things it got wrong that you caught.

## Backup

If the laptop or network fails, say: "The demo is in the repo and runs in three commands; let me walk the recorded run." Then use the 69-second video in the README, the evidence pack (`dax-panel/evidence/`), console screenshots, and `evals/results/latest.json` from `make eval`.
