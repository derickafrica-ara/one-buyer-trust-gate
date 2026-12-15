# Buyer 360: the rep's view, live in Salesforce

**What it is.** A Lightning app, **Buyer 360** (its first tab is the Buyer 360 page, then Contacts and Accounts), in the Developer Edition org. It opens on the synthetic buyer Maya Chen (Head of Credit Research, Northbridge Financial Group) and shows a sales rep everything S&P knows about her, plus what the AI agent is and isn't allowed to say.

**Why it exists (the story).** In discovery, S&P sales leaders asked: *"Before my rep picks up the phone, show me everything S&P knows about this buyer on one screen. And show me what the AI is not allowed to say."* (Synthetic: scenario fiction, not a real customer quote.) It is the answer to the customer problem in section 1: today each division sees only its own org, so a buyer S&P already serves starts cold (siloed data, cold leads). Buyer 360 ends the cold start. The page answers their three asks: one view across all four divisions, proof the AI never overshares, and a next step for the rep.

**What it is not.** This is the rep's view. Piper (Qualified) reads mapped Individual DMO fields; it does not read this page or the data graph.

## What's on the page, and how true each part is

| Part | Where the data comes from | Tag |
| --- | --- | --- |
| Record header and dark profile panel (left) | Name, title, firm, MDM golden record, record count, agent mode; three live counts; engagement score | Counts and IDs are Fact (live); the score, title and location are Synthetic |
| **Unified Profile** ("Live Data 360 profile data"), with **Refresh** | Left: the three division records and how each was joined. Arrow: identity resolution (ruleset `TGTN`, live timing). Right: the one unified profile. Data 360 SQL on the tuned ruleset: email to unified ID, every email in that profile, then the CRM Contacts behind them. Exact email (`TGEM`) is counted for the same emails Refresh runs the same Data 360 query again (no cache); the line under the title shows the time, query ms and query count | Fact (live org) |
| "Joined by" labels | Read from the records: two records that share an email are labelled "Same email"; the rest "Name + MDM parent". Not read from Data 360's match-rule metadata | Fact (derived) |
| "What built this profile" (4 tiles) | Informatica MDM, Data 360, Snowflake, Trust Gate: each a call made when the page opens | Fact for Data 360 and the Trust Gate; MDM and Snowflake are stand-in services, called live through the Named Credential |
| Tab **Journey**: "Unified profile journey across brands" | A grid: one row per brand (division org), one column per moment. Each touch is a card. *After: unified* numbers Maya's steps 1 to 7 and letters the two joins Salesforce adds (A. Ratings chat routed to MI, which sells RatingsDirect; B. same person by name + MDM parent). *Buying group* adds Tom Hargreaves and Aisha Bello and the roll-up to the Northbridge golden record (MDM-1027). *Before: silos* shows each brand seeing a stranger | Cards outlined green and marked Live are confirmed by the Trust Gate (Platts subscription, Ratings chat, MI opportunity, today's personalized reply); every other touch, and both colleagues, are Synthetic |
| Tab **Relationship** | The Trust Gate's projected payload, grouped by brand | Fact (live) |
| Tab **Activity** | The live Ratings chat plus made-up activity | Live item is Fact; the rest Synthetic |
| Tab **Match quality** | Profile counts live from Data 360 SQL; precision, recall and false merges as measured on 2026-12-12 ([ORG_DEPLOY_TEST.md](ORG_DEPLOY_TEST.md)) | Fact. "Tableau Next would own this panel in production" is an Assumption; the panel is drawn in the component |
| Tab **Tableau Next** (simulated) | The CRO's year-one view, same numbers as opener slide 8: four KPI tiles, three charts, five go-live measures, and an *Agentforce* button that opens a canned Agentforce for Analytics answer. Drawn in the component in Tableau Next's look (no logos) | Assumption: illustrative targets, baselined per site in Phase 0. Tableau Next is not in the org; the tab says "Simulated" on screen |
| **Agentforce Sales Agent** (top right) | A second agent in the org, `Buyer_360_Sales_Agent` (Agent Script), for the rep. Its one action, `BuyerBriefAction`, runs the same Trust Gate as the page: it returns the allowed facts and only the **names** of what is held back. Invoked from Apex with `generateAiAgentResponse`; each reply gets the same leak check | Fact once `make org-sales-agent` and `check_buyer360.apex` pass. It is a custom agent built for this demo, not Salesforce's packaged Agentforce Sales products (Assumption that production would start from those). The buyer email is a demo default in the agent (Maya); in production the page would pass it |
| Trust Gate: Allowed (with **Refresh**) | The Trust Gate's projected payload, exactly what the agents get. Refresh re-runs the gate and the MDM and Snowflake hops; the line under the title shows the decision time, gate ms and run count | Fact (live) |
| Trust Gate: Held back | Field **names** only. The other division's deal value, pricing and terms are never sent to the page. The rep's own division's subscription value and renewal date are shown under "Your team can see (the agents can't)" | Fact (live); per-division visibility in production is an Assumption (Data Spaces and sharing) |
| "0 of 5 held-back values reached the agent" | Apex checks every held-back value against the payload the agent would receive | Fact (live) |
| Test the buyer-facing agent | `generateAiAgentResponse` invocable action from Apex, agent `Platts_SDR_Agent`, asked as Maya | Fact (verified in the org 2026-12-13); the action itself: [Salesforce Developers blog](https://developer.salesforce.com/blogs/2025/04/invoke-agentforce-agents-with-apex-and-flow) |
| Leak check under each reply | Apex re-reads the record and checks the reply for every held-back value (number, formatted number, "480K" form, percentages, dates). A text scan, not a semantic judge | Fact (live) |
| Firm profile, buying group, extra activity, engagement score, next best action, portrait | `lwc/buyer360/synthetic.js` and an AI-generated portrait | Synthetic |

## Deploy (on the Mac, about 3 minutes)

This deploys **only** the Buyer 360 metadata (and adds the Buyer Brief action to the agent user's permission set). It does not touch the Named Credential, the External Credential or the Platts agent, so your hand-set credentials stay as they are.

```bash
cd ~/code/one-buyer-trust-gate
git pull
make boundary-restart        # picks up the boundary's new "hops" field; the tunnel URL does not change
make org-buyer360            # deploy the tab, assign the permission set, run the Apex tests and the live checks
make org-sales-agent         # first time only: publish and activate the rep-facing Buyer 360 sales agent
```

Pass looks like:

```
B360 identity ok=true ... sources=3 exact=2 tunedTotal=591 exactTotal=679 records=1097
B360 gate ok=true error=null mode=PERSONALIZED ... leaked=0 of 5
B360 hops=2 match score 1.0, steward-approved, parent MDM-1027
B360 agent ok=true ms=... reply=...
B360 sales agent ok=true ms=... reply=...     (after make org-sales-agent)
```

Then open it: App Launcher (the 9 dots) > search **Buyer 360** > the app. It opens on the Buyer 360 page with a dark nav bar.

If App Launcher finds nothing, the deploy did not reach the org. Run `sf org list metadata -m CustomApplication -o trustgate | grep Buyer` and `sf org list metadata -m CustomTab -o trustgate | grep Buyer`. Empty output means the deploy failed: run `make org-buyer360` again from the repo folder and read the first error.

If a check fails:

* `identity ok=false ... no unified profile` or an object error: the unified DMO names carry the ruleset ID. Change `TUNED` / `EXACT` at the top of `OneBuyerViewController.cls` to your ruleset IDs and redeploy with `make org-buyer360`.
* `hops=0`: the boundary is still the old process. Run `make boundary-restart`. The page still works without hops; the MDM and Snowflake boxes then show their default text.
* `sales agent ok=false`: run `make org-sales-agent` (the agent is not published or not active yet). If the CLI can't activate it, open Setup > Agentforce Agents > Buyer 360 Sales Agent and click Activate.
* `agent ok=false`: note the error. The rest of the page still works. In the panel, use Agentforce Builder Preview for the agent beat (it was proven there on 2026-12-12).
* `gate ... context unavailable (fail closed)`: the tunnel moved (the Mac slept). Run `SKIP_AGENT=1 make org-up` as before.
* `boundary returned 503 ... ERR_DNS_FAIL`: Cloudflare dropped the quick tunnel during a long sleep, but `cloudflared` kept running, so `make boundary-diag` shows `cloudflared running: yes` with tunnel `000`, and `.trustgate/tunnel.log` repeats `Unauthorized: Tunnel not found`. Run `SKIP_AGENT=1 make org-up`: it now checks the old tunnel answers before reusing it, and starts a new one (and updates the Named Credential URL) if not. Seen 2026-12-13.

## The 3-minute beat (section 4)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Header and the *Four front doors* strip (toggle *Before: 4 separate Pipers*, then *With Buyer 360*) | "Remember the problem: four Pipers, four strangers. Here is what each site's Piper knows about Maya now, and what it will never say. The Energy door is live: the Trust Gate decides the greeting." |
| 0:20 | Unified Profile | "Three records, one per brand, on the left. Data 360 identity resolution in the middle. One unified profile on the right. Exact email alone would have left her as two people." |
| 0:45 | Journey tab: *Before: silos*, then *After: unified*, then *Buying group* | "Before: four brands, four strangers. After: one journey, steps 1 to 7, with the two joins Salesforce adds. And her colleagues roll up to the same account." |
| 1:10 | Agentforce Sales Agent: *Brief me on Maya* | "The rep asks the sales agent for a brief." Wait for the live reply. Then *What is the MI deal worth?*: "Even the rep's own agent only knows the name of what is held back." |
| 1:50 | Trust Gate card | "One gate for every agent. Green is allowed. The locks are held back. Ratings analyst notes are behind the firewall for everyone." |
| 2:15 | Test the buyer-facing agent: *What is our deal worth?* | Refused. Point at the green leak-check chip: "Checked against every held-back value." |
| 2:45 | Footer | "This is the rep's view. Piper reads mapped Individual fields. Same identity, same policy, two read paths." |

Before the panel: open the tab once to warm it up, then click **New chat** on both agent cards.

## Four front doors (added 2026-12-14)

The strip under the record header answers the problem the demo opens with: four Piper agents, one per division website, that each see only their own org. Each door shows the site's Piper, whether it recognizes Maya, what it knows and what it will never say. *Before: 4 separate Pipers* shows them as strangers; *With Buyer 360* shows the shared view.

- The Energy door is live: its greeting follows the Trust Gate's mode (PERSONALIZED or GENERIC, fail closed) and its held-back count comes from the gate.
- The Ratings, MI and Indices doors are Synthetic (blue dot): this org runs one Piper stand-in, the Platts SDR agent.
- That each Piper reads only the approved fields Data 360 publishes for its site is an Assumption to verify with Qualified (Piper reads Individual DMO fields, not the data graph).
- A failed boundary call now shows one plain sentence ("Boundary unreachable, so the agent fails closed to a generic greeting") instead of the raw HTML error page.
- The profile panel is light, like a standard highlights panel.

## Journey map and Account 360 (added 2026-12-15)

**Journey map, redrawn as a subway map.** One row per touch, oldest at the top; four thin vertical lines, one per brand. Each touch is a numbered stop on its brand's line, and the route changes line where Salesforce joins two records (A: routed to MI because it sells RatingsDirect; B: same person by name + MDM parent). Text sits in its own column, so nothing overlaps at any screen width. *Before: silos* greys the stops and removes the route; *Buying group* adds Tom and Aisha on dashed routes. Green stops are confirmed live by the Trust Gate; the rest are Synthetic.

**Account 360 tab (new, in the Buyer 360 app).** Component `account360`, page and tab `Account_360`; open it from the header button *View Northbridge account*. It shows every person S&P knows at Northbridge Financial Group (MDM-1027):

- *How 14 division records became 9 people*: records grouped by org on the left (Piper badge where the record arrived through a Piper chat), real people on the right, lines coloured by match rule (same email, name + MDM parent, one record). Click a person or a record to trace it. *Before: 4 separate orgs* hides the people.
- *Who S&P knows, and through which door*: a person × division matrix (customer, open opportunity, engaged, whitespace).
- Division coverage, three account next best actions, and the account-level agent rules (same Trust Gate policy).
- Maya's three records are confirmed live from Data 360 when the page opens (same `identity` call as Buyer 360). Everyone else, every record key, product and number is Synthetic. The Sophie Laurent namesake at another firm illustrates the ambiguity guard; it is scenario data, not an org result.

Deploy both with `make org-buyer360` (it now includes `account360`, `FlexiPage:Account_360` and `CustomTab:Account_360`).

## Command Center tab (added 2026-12-15, art of the possible)

![Command Center preview](img/command-center.png)

**What it is.** A third tab in the Buyer 360 app: component `commandCenter`, page and tab `Command_Center`. It shows one rep's whole day and adds a "second brain" on top. Buyer 360 is one buyer, Account 360 is one account, Command Center is one seller's day.

- *The usual command center*: calendar, Slack threads, inbox, open deals, closed won and lost.
- *Build your forecast* (top right, beside the brief): the KPIs and charts a rep lives in. Won, Commit, Removed, Added and Your call across the top; Step 1 remove deals from commit, Step 2 add deals from best case or pipeline, Step 3 what is still open by stage, Step 4 closed so far and the projection against quota. It opens with the brain's two changes applied (one deal stalled in Legal removed, one verbal yes from call notes added): $3.9M won + $1.1M commit - $380K + $550K = $5.17M, 103% of the $5.0M quota. Every button recalculates the page.
- *The second brain*: a morning brief of three things that matter today, each with a "How I know" trail back to the call note, message, deal or pattern it came from; an Ask box with cited answers; and five views of what the brain knows (workstreams with open loops, people, things it has learned about the rep, where attention went by week, and a memory map).
- *Same Trust Gate*: ask "What does Energy charge Northbridge?" and the brain refuses, because pricing from another division is held back by the same policy Piper follows.

**What is real.** Nothing on this tab calls an API. It is a simulation to show what the rep's world could look like.

- Synthetic: the rep (Jordan Avery), every deal, message, meeting, note, pattern and number. Northbridge details match Buyer 360 and Account 360.
- Fact: Data 360 indexes unstructured content (search index, vector and hybrid search) and serves it to Agentforce through retrievers. Sources: https://www.salesforce.com/agentforce/agentforce-and-rag/ , https://trailhead.salesforce.com/content/learn/modules/search-index-types-data-cloud-quick-look/get-to-know-search-index-types-in-data-cloud , https://developer.salesforce.com/docs/data/data-cloud-dev/guide/dc-features-overview.html and https://www.salesforce.com/blog/powering-ai-with-salesforce-data-360-unstructured-data
- Assumption (to verify): Slack, email and calendar feeding a private memory space for each rep, and the pattern insights computed from closed deals.
- Design: the brain obeys the same Trust Gate; a rep's notes are private to the rep.

**How it would be built (sub-tab *How it's built*).** A proposed architecture for S&P, laid out like a personal second brain's own build diagram, with each part replaced by the Salesforce or enterprise product that would do the job. *Show what each box replaces* names the original part. Lenses light up one concern at a time (Data in, Agent runs, Guardrails, Evals).

| Layer | Proposed for S&P | Replaces | Tag |
| --- | --- | --- | --- |
| Where the rep works | Command Center (Lightning app page), Ask as an Agentforce employee agent in Salesforce and Slack, approvals through Flow and Tasks | Viewer pages, Ask panel, write controls | Built (the page); Fact (products) |
| Platform | Agentforce 360 Platform (Atlas Reasoning Engine, open model layer), Einstein Trust Layer plus the Trust Gate | Local server and its read-only rules | Fact; Trust Gate built in this repo |
| Agent runs | Morning brief, things learned, open loops, tasks, Ask, built with Agentforce, Prompt Builder and Flow | Scheduled and on-demand AI runs | Assumption for brief, learned and loops |
| Memory | Data 360 (unified profile, data graph, vector and hybrid search index), a private rep memory space, connectors and MuleSoft | Index, app data, indexer and scheduled jobs | Fact; rep memory is an Assumption |
| Sources | Sales Cloud, Slack, email and calendar through Einstein Activity Capture, Snowflake by Zero Copy, Informatica MDM, agent metadata | Notes vault, Slack, task list, skills | Fact; Slack feed and Snowflake wiring are Assumptions |
| Evals | Agentforce Testing Center, the Trust Gate evals already in CI | Acceptance checks, eval harnesses | Fact; CI evals built in this repo |

Sources for the product Facts: Agentforce Testing Center, https://www.salesforce.com/news/press-releases/2024/11/20/agentforce-testing-center-announcement/ ; Einstein Activity Capture, https://trailhead.salesforce.com/content/learn/modules/email-and-calendar-integrations-quick-look/learn-about-email-and-calendar-integration-tools ; Data 360 search index and retrievers, links above. The wiring between them for this use is an Assumption to verify in discovery.

Deploy with `make org-buyer360` (it now includes `commandCenter`, `FlexiPage:Command_Center` and `CustomTab:Command_Center`). The page needs no boundary, tunnel or agent.
