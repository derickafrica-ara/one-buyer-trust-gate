import { LightningElement } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { REP, KPIS, SOURCES, BRIEF, CALENDAR, UPNEXT, SLACK, MAIL, STAGES, DEALS, CLOSED, STREAMS, PEOPLE, PERSONA, KINDS, HEAT, HEAT_WEEKS, ARCH, ARCH_LENSES, ARCH_TAGS, FORECAST,
    MAP_NODES, MAP_EDGES, ASKS, ASK_FALLBACK, HONEST } from './brainData';

const TABS = [
    { v: 'streams', label: 'Workstreams' },
    { v: 'people', label: 'People' },
    { v: 'persona', label: 'About you' },
    { v: 'heat', label: 'Attention' },
    { v: 'map', label: 'Memory map' },
    { v: 'arch', label: 'How it\u2019s built' }
];
const TAG_CLS = { Synthetic: 'ftag ftag-synth', Fact: 'ftag ftag-fact', Assumption: 'ftag ftag-assume', Design: 'ftag ftag-design' };

function money(k) {
    if (k === 0) return '$0';
    if (Math.abs(k) >= 1000) return `$${(k / 1000).toFixed(2).replace(/0$/, '')}M`;
    return `$${k}K`;
}
const BRAIN_CALL = { removed: { kestrel: true }, added: { lindqvist: true } };

function src(code) {
    const s = SOURCES[code];
    return { code, label: s.label, glyph: s.glyph, cls: `src src-${code}` };
}

/** Sales Rep Command Center: the rep's day (calendar, Slack, inbox, pipeline, deals) with a "second brain"
 *  on top that remembers promises, people, workstreams and working patterns. Fully synthetic, no callouts. */
export default class CommandCenter extends NavigationMixin(LightningElement) {
    rep = REP;
    upnext = UPNEXT;
    closed = CLOSED;
    openBrief = 'b1';
    done = {};
    tab = 'streams';
    node = 'w1';
    askKey = null;
    askText = '';
    thinking = false;
    fallback = false;
    ticked = {};
    lens = 'all';
    fcRemoved = { ...BRAIN_CALL.removed };
    fcAdded = { ...BRAIN_CALL.added };
    fcFrom = 'best';
    msgTab = 'slack';
    dealTab = 'open';
    showWas = false;
    votes = {};
    _timer;

    disconnectedCallback() { clearTimeout(this._timer); }

    // ---------- header
    get greeting() {
        const h = new Date().getHours();
        const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
        return `${part}, ${REP.first}`;
    }
    get today() {
        return new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }
    get roleLine() { return `${this.today} · ${REP.role}, ${REP.division} · ${REP.territory}`; }
    get kpis() { return KPIS.map((k) => ({ ...k, cls: k.brain ? 'stat stat-brain' : 'stat' })); }

    // ---------- morning brief
    get brief() {
        return BRIEF.map((b, i) => {
            const open = this.openBrief === b.key;
            const done = !!this.done[b.key];
            const seen = [];
            b.trail.forEach((t) => { if (!seen.includes(t.src)) seen.push(t.src); });
            return {
                ...b, n: i + 1, open, done,
                cls: `bi${open ? ' bi-open' : ''}${done ? ' bi-done' : ''}`,
                from: `From ${seen.map((c) => SOURCES[c].label).join(', ').replace(/, ([^,]*)$/, ' and $1')}`,
                trail: b.trail.map((t) => ({ ...t, s: src(t.src) })),
                toggle: open ? 'Hide how I know' : `How I know · ${b.trail.length} memories`,
                btn: done ? 'Done' : b.action,
                showDraft: done && !!b.drafted
            };
        });
    }
    handleBrief(e) {
        const k = e.currentTarget.dataset.k;
        this.openBrief = this.openBrief === k ? null : k;
    }
    handleAct(e) {
        e.stopPropagation();
        const item = BRIEF.find((b) => b.key === e.currentTarget.dataset.k);
        if (item.nav) { this.go(item.nav); return; }
        this.done = { ...this.done, [item.key]: true };
        this.openBrief = item.key;
    }

    // ---------- ask
    get asks() { return ASKS.map((a) => ({ ...a, cls: `askchip${this.askKey === a.key ? ' askchip-on' : ''}` })); }
    get answer() {
        if (this.thinking || (!this.askKey && !this.fallback)) return null;
        if (this.fallback) return { a: ASK_FALLBACK, cls: 'ans', cites: [], held: false };
        const a = ASKS.find((x) => x.key === this.askKey);
        return { ...a, cls: a.held ? 'ans ans-held' : 'ans', cites: a.cites.map((c) => ({ ...c, s: src(c.src) })) };
    }
    get hasCites() { return this.answer && this.answer.cites.length > 0; }
    handleAskChip(e) { this.ask(e.currentTarget.dataset.k); }
    handleAskInput(e) { this.askText = e.target.value; }
    handleAskKey(e) { if (e.key === 'Enter') this.handleAskGo(); }
    handleAskGo() {
        const t = (this.askText || '').toLowerCase().trim();
        if (!t) return;
        // Most specific first: the held-back pricing question wins over generic words.
        const order = [...ASKS].reverse();
        const hit = order.find((a) => a.words.some((w) => t.includes(w)));
        this.ask(hit ? hit.key : null);
    }
    ask(key) {
        clearTimeout(this._timer);
        this.thinking = true;
        this.askKey = key;
        this.fallback = !key;
        if (key) this.askText = ASKS.find((a) => a.key === key).q;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        this._timer = setTimeout(() => { this.thinking = false; }, 650);
    }

    // ---------- forecast builder
    get fc() {
        const removedAmt = FORECAST.commit.filter((d) => this.fcRemoved[d.key]).reduce((a, d) => a + d.amount, 0);
        const addedAmt = FORECAST.candidates.filter((d) => this.fcAdded[d.key]).reduce((a, d) => a + d.amount, 0);
        const commit = FORECAST.commit.reduce((a, d) => a + d.amount, 0);
        const call = FORECAST.won + commit - removedAmt + addedAmt;
        return { removedAmt, addedAmt, commit, call, gap: call - FORECAST.quota };
    }
    get fcTiles() {
        const f = this.fc;
        return [
            { key: 't1', label: 'Won', value: money(FORECAST.won), cls: 'fct' },
            { key: 't2', label: 'Commit', value: money(f.commit), cls: 'fct' },
            { key: 't3', label: 'Removed', value: f.removedAmt ? `-${money(f.removedAmt)}` : '$0', cls: 'fct fct-neg' },
            { key: 't4', label: 'Added', value: f.addedAmt ? `+${money(f.addedAmt)}` : '$0', cls: 'fct fct-pos' },
            { key: 't5', label: 'Your call', value: money(f.call), cls: 'fct fct-call' }
        ];
    }
    get fcBar() {
        // the track runs to 115% of quota so an over-quota call still has room; the tick marks quota
        const f = this.fc;
        const pct = Math.round((f.call / FORECAST.quota) * 100);
        const w = Math.min(100, (f.call / (FORECAST.quota * 1.15)) * 100);
        return { style: `width:${w.toFixed(1)}%`, cls: f.gap >= 0 ? 'fcbar-v' : 'fcbar-v fcbar-short', note: `${pct}% of the ${money(FORECAST.quota)} quota` };
    }
    get fcVerdict() {
        const g = this.fc.gap;
        if (g === 0) return { text: 'Exactly on quota', cls: 'pill pill-good' };
        return g > 0
            ? { text: `${money(g)} over quota`, cls: 'pill pill-good' }
            : { text: `${money(-g)} short of quota`, cls: 'pill pill-need' };
    }
    get fcCommit() {
        return FORECAST.commit.map((d, i) => {
            const off = !!this.fcRemoved[d.key];
            return { ...d, n: i + 1, amt: money(d.amount), off, hasHint: !!d.hint, cls: `fcr${off ? ' fcr-off' : ''}`, btn: off ? 'Put back' : 'Remove' };
        });
    }
    get fcCandidates() {
        return FORECAST.candidates.filter((d) => d.from === this.fcFrom).map((d, i) => {
            const on = !!this.fcAdded[d.key];
            return { ...d, n: i + 1, amt: money(d.amount), on, hcls: d.suggest ? 'recall' : 'fc-warn',
                cls: `fcr${on ? ' fcr-on' : ''}`, btn: on ? 'Added' : 'Add' };
        });
    }
    get fcFromBtns() {
        return [{ v: 'best', label: 'Best case' }, { v: 'pipe', label: 'Pipeline' }]
            .map((b) => ({ ...b, cls: `seg-b${this.fcFrom === b.v ? ' seg-on' : ''}` }));
    }
    get fcFunnel() {
        // what is still open and not in your call, by stage
        const inCall = {};
        FORECAST.commit.forEach((d) => { if (!this.fcRemoved[d.key]) inCall[d.stage] = (inCall[d.stage] || 0) + d.amount; });
        FORECAST.candidates.forEach((d) => { if (this.fcAdded[d.key]) inCall[d.stage] = (inCall[d.stage] || 0) + d.amount; });
        const rows = FORECAST.stages.map((s) => ({ key: s.key, left: s.total - (inCall[s.key] || 0) }));
        const max = Math.max(...rows.map((r) => r.left));
        return rows.map((r, i) => ({
            ...r, amt: money(r.left), cls: `fseg fseg-${i}`,
            style: `height:${Math.round(48 + (r.left / max) * 84)}px`
        }));
    }
    get fcRemaining() { return money(this.fcFunnel.reduce((a, r) => a + r.left, 0)); }
    get fcCallLabel() { return money(this.fc.call); }
    get fcChart() {
        const W = 360, H = 180, weeks = 13, top = 5600;
        const x = (i) => Math.round((i / (weeks - 1)) * W);
        const y = (v) => Math.round(H - (v / top) * H);
        const act = FORECAST.weeks;
        const last = act.length - 1;
        const call = this.fc.call;
        const proj = [act[last], Math.round((act[last] + call) / 2), call];
        const line = (pts) => pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join(' ');
        const aPts = act.map((v, i) => [x(i), y(v)]);
        const pPts = proj.map((v, i) => [x(last + i), y(v)]);
        return {
            view: `0 0 ${W} ${H + 16}`,
            actual: `${line(aPts)} L${x(last)} ${H} L0 ${H} Z`,
            actualLine: line(aPts),
            proj: `${line(pPts)} L${W} ${H} L${x(last)} ${H} Z`,
            projLine: line(pPts),
            quotaY: y(FORECAST.quota), endX: W, endY: y(call), nowX: x(last), h: H, labelY: H + 13
        };
    }
    handleFcRemove(e) {
        const k = e.currentTarget.dataset.k;
        this.fcRemoved = { ...this.fcRemoved, [k]: !this.fcRemoved[k] };
    }
    handleFcAdd(e) {
        const k = e.currentTarget.dataset.k;
        this.fcAdded = { ...this.fcAdded, [k]: !this.fcAdded[k] };
    }
    handleFcFrom(e) { this.fcFrom = e.currentTarget.dataset.v; }
    handleFcMine() { this.fcRemoved = {}; this.fcAdded = {}; }
    handleFcBrain() { this.fcRemoved = { ...BRAIN_CALL.removed }; this.fcAdded = { ...BRAIN_CALL.added }; this.fcFrom = 'best'; }

    // ---------- today
    get calendar() {
        const d = new Date();
        const now = d.getHours() + d.getMinutes() / 60;
        const inDay = now >= 8 && now < 17;
        const next = inDay ? CALENDAR.find((c) => c.start + 0.5 > now) : null;
        return CALENDAR.map((c) => {
            const past = inDay && next && c.start < next.start;
            const isNext = next && next.key === c.key;
            return { ...c, isNext, cls: `ev${past ? ' ev-past' : ''}${isNext ? ' ev-next' : ''}${c.brain ? ' ev-brain' : ''}` };
        });
    }
    get slack() { return SLACK.map((s) => ({ ...s, tcls: `pill pill-${s.tone}` })); }
    get msgTabs() {
        return [{ v: 'slack', label: 'Slack' }, { v: 'mail', label: 'Inbox' }]
            .map((t) => ({ ...t, cls: `seg-b${this.msgTab === t.v ? ' seg-on' : ''}` }));
    }
    get isSlack() { return this.msgTab === 'slack'; }
    get msgNote() { return this.isSlack ? '4 threads that involve you, 2 need a reply' : '3 emails worth your time, out of 47'; }
    handleMsgTab(e) { this.msgTab = e.currentTarget.dataset.v; }
    get dealTabs() {
        return [{ v: 'open', label: 'Open' }, { v: 'closed', label: 'Closed' }]
            .map((t) => ({ ...t, cls: `seg-b${this.dealTab === t.v ? ' seg-on' : ''}` }));
    }
    get isOpenDeals() { return this.dealTab === 'open'; }
    get dealNote() { return this.isOpenDeals ? 'The 5 that need you today' : 'This quarter, with the lesson each left'; }
    handleDealTab(e) { this.dealTab = e.currentTarget.dataset.v; }
    get mail() { return MAIL.map((m) => ({ ...m, tcls: `pill pill-${m.tone}` })); }

    // ---------- pipeline
    get stages() {
        const max = Math.max(...STAGES.map((s) => s.amount));
        return STAGES.map((s) => ({ ...s, style: `width:${Math.round((s.amount / max) * 100)}%`, sub: `${s.deals} deals` }));
    }
    get deals() { return DEALS.map((d) => ({ ...d, mcls: `memo memo-${d.tone}` })); }
    get closedRows() { return CLOSED.rows.map((r) => ({ ...r, rcls: r.result === 'Won' ? 'res res-won' : 'res res-lost' })); }

    // ---------- brain tabs
    get tabs() { return TABS.map((t) => ({ ...t, cls: `tab${this.tab === t.v ? ' tab-on' : ''}` })); }
    get isStreams() { return this.tab === 'streams'; }
    get isPeople() { return this.tab === 'people'; }
    get isPersona() { return this.tab === 'persona'; }
    get isMap() { return this.tab === 'map'; }
    handleTab(e) { this.tab = e.currentTarget.dataset.v; }

    get streams() {
        const C = 2 * Math.PI * 17;
        return STREAMS.map((s) => {
            const open = s.open.map((o, i) => {
                const key = `${s.key}-${i}`;
                const done = !!this.ticked[key];
                return { key, text: o, done, cls: done ? 'loop loop-done' : 'loop' };
            });
            const left = open.filter((o) => !o.done).length;
            const total = open.length || 1;
            return {
                ...s, open, left, hasOpen: open.length > 0,
                meta: `${left === 1 ? '1 open loop' : `${left} open loops`} · touched ${s.touched.toLowerCase()}`,
                ringCls: left === 0 ? 'ring-v ring-clear' : 'ring-v',
                dash: `${(C * (total - left)) / total} ${C}`
            };
        });
    }
    handleTick(e) {
        const k = e.currentTarget.dataset.k;
        this.ticked = { ...this.ticked, [k]: !this.ticked[k] };
    }
    get people() {
        return PEOPLE.map((p) => ({ ...p, knows: p.knows.map((k, i) => ({ key: `${p.key}-${i}`, text: k })), hasNav: !!p.nav }));
    }
    get persona() {
        return PERSONA.map((h, i) => {
            const v = this.votes[h.key];
            return {
                ...h, n: String(i + 1).padStart(2, '0'), kindLabel: KINDS[h.kind],
                cls: `learn learn-${h.kind}`, kcls: `kind kind-${h.kind}`,
                chips: h.chips.map((c, j) => ({ key: `${h.key}-${j}`, text: c })),
                upCls: v === 'up' ? 'vote vote-on' : 'vote', downCls: v === 'down' ? 'vote vote-on' : 'vote',
                thanks: v === 'up' ? 'Kept' : v === 'down' ? 'Will stop using this' : ''
            };
        });
    }
    handleVote(e) {
        const { k, v } = e.currentTarget.dataset;
        this.votes = { ...this.votes, [k]: this.votes[k] === v ? null : v };
    }
    get isHeat() { return this.tab === 'heat'; }
    get heatWeeks() { return HEAT_WEEKS.map((w, i) => ({ key: `hw${i}`, text: w })); }
    get heat() {
        return HEAT.map((r) => ({
            ...r, ncls: r.cold ? 'heat-note heat-cold' : 'heat-note',
            cells: r.cells.map((c, i) => ({ key: `${r.key}-${i}`, cls: `hc hc-${c}` }))
        }));
    }

    // ---------- memory map
    get linked() {
        const set = new Set([this.node]);
        MAP_EDGES.forEach(([a, b]) => { if (a === this.node) set.add(b); if (b === this.node) set.add(a); });
        return set;
    }
    get mapEdges() {
        const pos = {};
        MAP_NODES.forEach((n) => { pos[n.id] = n; });
        return MAP_EDGES.map(([a, b]) => {
            const on = a === this.node || b === this.node;
            return { key: `${a}-${b}`, x1: pos[a].x, y1: pos[a].y, x2: pos[b].x, y2: pos[b].y, cls: on ? 'edge edge-on' : 'edge' };
        });
    }
    get mapNodes() {
        const linked = this.linked;
        return MAP_NODES.map((n) => {
            const r = n.kind === 'you' ? 22 : n.kind === 'stream' ? 13 : 8;
            const sel = n.id === this.node;
            return {
                ...n, r, ty: n.y + r + 14, ring: r + 5, sel,
                cls: `node node-${n.kind}${sel ? ' node-sel' : ''}${linked.has(n.id) ? '' : ' node-dim'}`
            };
        });
    }
    get nodeInfo() {
        const n = MAP_NODES.find((x) => x.id === this.node);
        const kind = { you: 'You', stream: 'Workstream', person: 'Person', pattern: 'Pattern' }[n.kind];
        return { label: n.label, kind, note: n.note, links: `${this.linked.size - 1} linked memories` };
    }
    handleNode(e) { this.node = e.currentTarget.dataset.id; }

    // ---------- how it would be built
    get isArch() { return this.tab === 'arch'; }
    get lenses() { return ARCH_LENSES.map((l) => ({ ...l, cls: `lens${this.lens === l.v ? ' lens-on' : ''}` })); }
    get wasLabel() { return this.showWas ? 'Hide what each box replaces' : 'Show what each box replaces'; }
    get arch() {
        return ARCH.map((row) => ({
            ...row,
            cls: `arow arow-${row.tone}${row.group ? ' arow-group' : ''}`,
            hasFlow: !!row.flow,
            flow: (row.flow || []).map((f) => ({ ...f, cls: `aflow aflow-${f.kind}`, arrow: f.dir === 'up' ? '\u2191' : '\u2193' })),
            boxes: row.boxes.map((b) => {
                const lit = this.lens === 'all' || b.lens.includes(this.lens);
                return {
                    ...b, tagLabel: ARCH_TAGS[b.tag], tcls: `atag atag-${b.tag}`, wasText: `Replaces: ${b.was}`,
                    cls: `abox abox-${row.tone}${b.wide ? ' abox-wide' : ''}${lit ? '' : ' abox-dim'}`
                };
            })
        }));
    }
    get archTags() { return Object.keys(ARCH_TAGS).map((k) => ({ key: k, label: ARCH_TAGS[k], cls: `atag atag-${k}` })); }
    handleShowArch() {
        this.tab = 'arch';
        const card = this.template.querySelector('[data-id="brain"]');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    handleLens(e) { this.lens = e.currentTarget.dataset.v; }
    handleWas() { this.showWas = !this.showWas; }

    // ---------- footer + navigation
    get honest() { return HONEST.map((h) => ({ ...h, cls: TAG_CLS[h.tag] })); }
    handleNav(e) { this.go(e.currentTarget.dataset.nav); }
    go(apiName) {
        this[NavigationMixin.Navigate]({ type: 'standard__navItemPage', attributes: { apiName } });
    }
}
