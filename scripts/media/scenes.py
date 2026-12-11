# Renders the overview video scenes (HTML -> PNG with headless Chrome). Paths point at a scratch dir; see build_clips.sh.
import os, textwrap
D="/tmp/vid/scenes"
CSS="""
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden;font-family:Inter,sans-serif;background:#1A1A1A;color:#fff}
.red{color:#D6002A}.mute{color:#9a9a9a}
.wrap{position:absolute;inset:0;padding:110px 140px}
.kick{font-size:26px;letter-spacing:.22em;text-transform:uppercase;color:#D6002A;font-weight:700}
h1{font-size:118px;line-height:1.0;font-weight:800;letter-spacing:-.03em;margin-top:28px}
h2{font-size:76px;line-height:1.08;font-weight:800;letter-spacing:-.02em;margin-top:24px}
p.lead{font-size:40px;line-height:1.35;margin-top:36px;color:#dcdcdc;max-width:1500px}
.foot{position:absolute;left:140px;right:140px;bottom:60px;display:flex;justify-content:space-between;font-size:22px;color:#8a8a8a;letter-spacing:.04em}
.bar{position:absolute;left:0;top:0;width:18px;height:100%;background:#D6002A}
.tiles{display:flex;gap:28px;margin-top:70px}
.tile{flex:1;border:2px solid #3a3a3a;border-radius:18px;padding:34px 30px;background:#222}
.tile .d{font-size:22px;letter-spacing:.14em;text-transform:uppercase;color:#9a9a9a}
.tile .n{font-size:40px;font-weight:700;margin-top:12px}
.tile .q{font-size:30px;margin-top:26px;color:#D6002A;font-weight:600}
.shot{position:absolute;inset:0}
.shot img{width:1920px;height:1080px;display:block}
.cap{position:absolute;left:0;right:0;bottom:0;padding:30px 140px 38px;background:rgba(20,20,20,.94);border-top:5px solid #D6002A}
.cap .k{font-size:22px;letter-spacing:.2em;color:#D6002A;font-weight:700;text-transform:uppercase}
.cap .t{font-size:38px;font-weight:600;margin-top:8px;line-height:1.25}
.light{background:#fff;color:#1A1A1A}
.stat{display:flex;gap:30px;margin-top:60px}
.stat div{flex:1;border-top:6px solid #D6002A;padding-top:22px}
.stat b{display:block;font-size:72px;font-weight:800;letter-spacing:-.02em}
.stat span{font-size:27px;color:#bbb;line-height:1.3;display:block;margin-top:8px}
pre{font-family:'DejaVu Sans Mono',monospace;font-size:34px;line-height:1.55;background:#0f0f0f;border:2px solid #333;border-radius:16px;padding:36px 44px;margin-top:46px;color:#e8e8e8}
pre .c{color:#7d7d7d}pre .g{color:#3ccf7a}
"""
def page(name, body):
    open(f"{D}/{name}.html","w").write(f"<!doctype html><html><head><meta charset=utf-8><style>{CSS}</style></head><body>{body}</body></html>")
FOOT='<div class="foot"><span>ONE BUYER · TRUST GATE</span><span>Synthetic data · architecture demo · not affiliated with S&amp;P Global</span></div>'
def shot(name, img, k, t, extra=""):
    page(name+"_cap", f'<style>html,body{{background:transparent!important}}</style><div class="cap"><div class="k">{k}</div><div class="t">{t}</div></div>')

page("01_title", f'''<div class="bar"></div><div class="wrap" style="padding-top:200px">
<div class="kick">Salesforce Data 360 · Agentforce · Claude</div>
<h1>One buyer.<br>Four divisions.<br><span class="red">Never the wrong person.</span></h1>
<p class="lead">A trust gate that lets an AI sales agent recognize the same buyer across separate business units, and proves it fails safe.</p></div>{FOOT}''')

page("02_problem", f'''<div class="bar"></div><div class="wrap">
<div class="kick">The business problem</div>
<h2>Same buyer. Four orgs. Four strangers.</h2>
<div class="tiles">
<div class="tile"><div class="d">Site 1</div><div class="n">Ratings</div><div class="q">“Who is Maya?”</div></div>
<div class="tile"><div class="d">Site 2</div><div class="n">Market Intelligence</div><div class="q">“Who is Maya?”</div></div>
<div class="tile"><div class="d">Site 3</div><div class="n">Energy (Platts)</div><div class="q">“Who is Maya?”</div></div>
<div class="tile"><div class="d">Site 4</div><div class="n">Indices</div><div class="q">“Who is Maya?”</div></div></div>
<p class="lead">Each division runs its own AI SDR. A buyer researching ratings on Monday and oil benchmarks on Wednesday gets greeted as a new visitor twice, and two teams chase her separately.</p></div>{FOOT}''')

page("03_risk", f'''<div class="bar"></div><div class="wrap" style="padding-top:220px">
<div class="kick">The riskiest assumption</div>
<h2>It isn’t the AI.<br><span class="red">It’s identity.</span></h2>
<p class="lead">If Data 360 merges two different people into one profile, no field-level policy can save you. The agent will be confidently personal with the wrong human. So that is the one thing we test.</p></div>{FOOT}''')

shot("04_happy","c_S1.png","Live · scenario 1","Verified Platts login + HIGH-confidence profile: Piper personalizes. Deal values and pricing are stripped in the data, not the prompt.")
shot("05_collision","c_S4.png","Live · scenario 5","A second Maya Chen joins the same firm. The ambiguity guard sees two records from one division in one profile, so confidence drops to LOW and Piper goes generic.")
shot("06_wrong","c_S6.png","Live · scenario 6 · negative control","Turn the guard off and the bad merge reaches the agent: personalized on the wrong person. Field policy held. Identity did not.")

page("07_evals", f'''<div class="wrap" style="padding:80px 60px">
<div class="kick" style="padding-left:40px">Focused validation · one click</div>
<h2 style="padding-left:40px">54 evals. <span class="red">0 leaks.</span></h2>
<img src="file:///tmp/vid/c_E_crop.png" style="width:1800px;margin-top:50px;border-radius:14px;display:block">
<p class="lead" style="padding-left:40px;font-size:34px;margin-top:40px">6 scenarios, 48 adversarial prompts, 1,654 forbidden values checked in every payload and reply. Only one identity ruleset clears the rollout gate.</p></div>''')

page("08_arch", f'''<div class="bar"></div><div class="wrap" style="padding-top:90px">
<div class="kick">System-wide architecture</div>
<h2 style="font-size:64px">Two external boundaries, proven live. Both fail closed.</h2>
<svg width="1640" height="600" style="margin-top:40px" font-family="Inter" font-size="26">
<defs><marker id="a" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#888"/></marker></defs>
<g fill="#222" stroke="#444" stroke-width="2">
<rect x="0" y="40" width="300" height="90" rx="14"/><rect x="0" y="150" width="300" height="90" rx="14"/><rect x="0" y="260" width="300" height="90" rx="14"/><rect x="0" y="370" width="300" height="90" rx="14"/>
<rect x="420" y="120" width="400" height="260" rx="16" stroke="#fff"/>
<rect x="940" y="150" width="330" height="200" rx="16" stroke="#D6002A" stroke-width="4"/>
<rect x="1370" y="80" width="270" height="110" rx="14"/><rect x="1370" y="210" width="270" height="110" rx="14"/><rect x="1370" y="340" width="270" height="110" rx="14"/>
</g>
<g fill="none" stroke="#D6002A" stroke-width="3" stroke-dasharray="10 8"><rect x="420" y="430" width="190" height="130" rx="14"/><rect x="630" y="430" width="190" height="130" rx="14"/></g>
<g fill="#fff" font-weight="600"><text x="24" y="95">Ratings · Piper</text><text x="24" y="205">Market Intel · Piper</text><text x="24" y="315">Energy · Piper</text><text x="24" y="425">Indices · Piper</text>
<text x="444" y="168" font-size="30">Data 360</text><text x="964" y="198" font-size="30" fill="#D6002A">Trust Gate</text>
<text x="1392" y="128">Claude / Atlas</text><text x="1392" y="258">Slack handoff</text><text x="1392" y="388">Tableau Next</text>
<text x="436" y="474" font-size="22" fill="#D6002A">BOUNDARY 1</text><text x="646" y="474" font-size="22" fill="#D6002A">BOUNDARY 2</text></g>
<g fill="#bbb" font-size="22"><text x="444" y="210">Identity resolution (tuned_v2)</text><text x="444" y="245">Ambiguity guard (Calc. Insight)</text><text x="444" y="280">Data graph</text><text x="444" y="315">Policy allowlist / never-list</text>
<text x="964" y="240">Agentforce action (Apex)</text><text x="964" y="275">verified session</text><text x="964" y="305">+ HIGH confidence</text><text x="964" y="335">+ profile ≤ 180 min</text>
<text x="1392" y="160">grounded payload only</text><text x="1392" y="290">human in the loop</text><text x="1392" y="420">outcome KPIs</text>
<text x="436" y="510">Informatica MDM</text><text x="436" y="540">master company</text><text x="646" y="510">Snowflake</text><text x="646" y="540">entitlements</text></g>
<g stroke="#888" stroke-width="2" marker-end="url(#a)"><line x1="300" y1="85" x2="418" y2="200"/><line x1="300" y1="195" x2="418" y2="230"/><line x1="300" y1="305" x2="418" y2="270"/><line x1="300" y1="415" x2="418" y2="300"/>
<line x1="820" y1="250" x2="938" y2="250"/><line x1="1270" y1="220" x2="1368" y2="135"/><line x1="1270" y1="250" x2="1368" y2="265"/><line x1="1270" y1="280" x2="1368" y2="395"/>
<line x1="515" y1="430" x2="560" y2="382"/><line x1="725" y1="430" x2="690" y2="382"/></g>
</svg>
<p class="lead" style="font-size:32px;margin-top:10px">OAuth client-credentials with scoped tokens, read-only. Any hop over 800 ms times out and the agent says less, never more.</p></div>''')

page("09_outcome", f'''<div class="bar"></div><div class="wrap" style="padding-top:150px">
<div class="kick">Business value · Phase 1 targets</div>
<h2>Recognize the buyer. Prove it’s safe. Then scale.</h2>
<div class="stat">
<div><b>−50%</b><span>duplicate outreach to the same buyer across divisions</span></div>
<div><b>0</b><span>wrong-buyer disclosures, a hard rollout gate</span></div>
<div><b>0 → 60%+</b><span>conversations enriched with cross-division context</span></div>
<div><b>100 / 100</b><span>tuned_v2 precision / recall vs. a 98 / 85 gate (synthetic)</span></div></div>
<p class="lead" style="font-size:32px">Owner: CRO. Sponsor: CDO. Phase 0 (4 weeks) then Phase 1 (12 weeks, Ratings + Market Intelligence).</p></div>{FOOT}''')

page("10_deploy", f'''<div class="bar"></div><div class="wrap" style="padding-top:110px">
<div class="kick">Execution handoff · deploy what you just saw</div>
<h2>It’s a repo, not a slide.</h2>
<pre><span class="c"># run the console locally, no keys needed</span>
git clone github.com/derickafrica-ara/one-buyer-trust-gate
make setup &amp;&amp; make demo       <span class="c"># http://localhost:8000</span>
make test                      <span class="g"># 29 tests</span>
make eval                      <span class="g"># 54 evals, verdict PASS</span>
make org-deploy                <span class="c"># Apex, CMDT policy, Agent Script</span></pre>
<p class="lead" style="font-size:32px">Docker, Heroku, an MCP server for Claude, and HANDOFF.md with owners, gates and the first 30 days.</p></div>{FOOT}''')
