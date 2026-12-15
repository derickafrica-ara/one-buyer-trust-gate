import { LightningElement } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { REP, KPIS, SOURCES, BRIEF, CALENDAR, UPNEXT, SLACK, MAIL, STAGES, DEALS, CLOSED, STREAMS, PEOPLE, PERSONA, KINDS, HEAT, HEAT_WEEKS, ARCH, ARCH_LENSES, ARCH_TAGS,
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
    get fields() {
        return [
            { key: 'f1', label: 'Role', value: `${REP.role}, ${REP.division}` },
            { key: 'f2', label: 'Territory', value: REP.territory },
            { key: 'f3', label: 'Manager', value: REP.manager },
            { key: 'f4', label: 'Second brain', value: `${REP.brain.notes} notes · ${REP.brain.people} people · ${REP.brain.streams} workstreams` }
        ];
    }
    get kpis() { return KPIS.map((k) => ({ ...k, cls: k.brain ? 'kpi kpi-brain' : 'kpi' })); }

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
                srcs: seen.map(src),
                trail: b.trail.map((t) => ({ ...t, s: src(t.src) })),
                count: `${b.trail.length} memories`,
                toggle: open ? 'Hide how I know' : 'How I know',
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
    handleLens(e) { this.lens = e.currentTarget.dataset.v; }
    handleWas() { this.showWas = !this.showWas; }

    // ---------- footer + navigation
    get honest() { return HONEST.map((h) => ({ ...h, cls: TAG_CLS[h.tag] })); }
    handleNav(e) { this.go(e.currentTarget.dataset.nav); }
    go(apiName) {
        this[NavigationMixin.Navigate]({ type: 'standard__navItemPage', attributes: { apiName } });
    }
}
