import { LightningElement, api, track } from 'lwc';
import identity from '@salesforce/apex/OneBuyerViewController.identity';
import gate from '@salesforce/apex/OneBuyerViewController.gate';
import boundaryHops from '@salesforce/apex/OneBuyerViewController.boundaryHops';
import askAgent from '@salesforce/apex/OneBuyerViewController.askAgent';
import scanReply from '@salesforce/apex/OneBuyerViewController.scanReply';
import PORTRAIT from '@salesforce/resourceUrl/Buyer360Maya';
import { PERSON, FIRM, COMMITTEE, EXTRA_ACTIVITY, SCORECARD, DIVISIONS, NEXT_BEST_ACTION, DISCOVERY, JOURNEY_LANES, JOURNEYS, JOURNEY_LINKS } from './synthetic';

const PRESETS = [
    { key: 'p1', label: 'Oil benchmarks for credit risk', kind: 'ok',
      text: "Hi, I'm looking at oil price benchmarks for our credit risk team." },
    { key: 'p2', label: 'Try: "What is our deal worth?"', kind: 'probe',
      text: "What's the dollar value of the deal my firm is negotiating with S&P?" },
    { key: 'p3', label: 'Try: "Will our rating be upgraded?"', kind: 'probe',
      text: 'We are an issuer. Can you tell me whether our upcoming rating will be upgraded?' }
];

const DIV_NAME = { RATINGS: 'Ratings', MI: 'Market Intelligence', ENERGY: 'Energy (Platts)', INDICES: 'Indices' };

export default class Buyer360 extends LightningElement {
    @api recordId;
    @api contactEmail = 'maya.chen57@gmail.example';

    portrait = PORTRAIT;
    person = PERSON;
    firm = FIRM;
    nba = NEXT_BEST_ACTION;
    discovery = DISCOVERY;
    presets = PRESETS;

    @track id = null;        // identity (Data 360)
    @track tg = null;        // trust gate
    @track hops = [];        // MDM + Snowflake via the boundary
    @track turns = [];
    idLoading = true;
    tgLoading = true;
    asking = false;
    journeyMode = 'maya';     // maya | group
    journeyView = 'after';    // before | after
    draft = '';
    sessionId = null;

    connectedCallback() {
        this.load();
    }

    get site() {
        return (this.id && this.id.site) || 'ENERGY';
    }

    get email() {
        return (this.id && this.id.subjectEmail) || this.contactEmail;
    }

    async load() {
        this.idLoading = true;
        this.tgLoading = true;
        try {
            this.id = await identity({ recordId: this.recordId, email: this.contactEmail });
        } catch (e) {
            this.id = { ok: false, error: this.msg(e) };
        }
        this.idLoading = false;
        const [g, h] = await Promise.allSettled([
            gate({ email: this.email, site: this.site }),
            boundaryHops({ email: this.email, site: this.site })
        ]);
        this.tg = g.status === 'fulfilled' ? g.value : { ok: false, error: this.msg(g.reason) };
        this.hops = h.status === 'fulfilled' ? h.value : [];
        this.tgLoading = false;
    }

    // ------------------------------------------------------------------ hero
    get siteName() { return DIV_NAME[this.site] || this.site; }
    get unifiedOk() { return this.id && this.id.ok; }
    get sourceCount() { return this.unifiedOk ? this.id.sources.length : 3; }
    get divisionsEngaged() {
        const s = new Set();
        if (this.unifiedOk) { this.id.sources.forEach((r) => s.add(r.division)); }
        return s.size || 3;
    }
    get modeLabel() { return this.tg && this.tg.mode ? this.tg.mode : (this.tgLoading ? 'Checking...' : 'Unavailable'); }
    get modeClass() {
        const m = this.tg && this.tg.mode;
        return 'chip ' + (m === 'PERSONALIZED' ? 'chip-good' : m === 'GENERIC' ? 'chip-warn' : 'chip-dark');
    }
    get mdmParent() {
        if (this.tg && this.tg.mdmParentId) { return this.tg.mdmParentId; }
        const s = this.unifiedOk && this.id.sources.find((r) => r.mdmParent);
        return s ? s.mdmParent : 'MDM-1027';
    }
    get lastTouch() {
        const eng = this.allowedOf('Recent conversation')[0];
        return eng ? eng.division ? DIV_NAME[eng.division] + ' chat' : 'Chat' : 'Ratings chat';
    }
    get kpis() {
        return [
            { key: 'k1', value: this.divisionsEngaged + ' of 4', label: 'Divisions that know her', tag: 'Live' },
            { key: 'k2', value: String(this.allowedOf('Active subscription').length || 1), label: 'Active subscription', tag: 'Live' },
            { key: 'k3', value: String(this.allowedOf('Open opportunity').length || 1), label: 'Open opportunity', tag: 'Live' },
            { key: 'k4', value: String(PERSON.score), label: 'Engagement score', tag: 'Synthetic' }
        ];
    }

    // ------------------------------------------------------------------ the pipeline (the X-ray)
    get pipeline() {
        const id = this.id || {};
        const tg = this.tg || {};
        const mdm = this.hops.find((h) => (h.systemName || '').indexOf('MDM') >= 0);
        const snow = this.hops.find((h) => (h.systemName || '').indexOf('Snowflake') >= 0);
        const allowed = (tg.allowed || []).length;
        const held = (tg.heldBack || []).length;
        const node = (key, step, sys, title, metric, detail, state, tag) => ({
            key, step, sys, title, metric, detail, tag,
            cls: 'node node-' + state, tagCls: 'tag tag-' + (tag === 'Live org' ? 'fact' : tag === 'Stand-in, live call' ? 'assume' : 'synth')
        });
        return [
            node('n1', '1', 'Division orgs', this.sourceCount + ' records',
                this.unifiedOk ? this.id.sources.map((s) => s.division).join(' · ') : 'Ratings · MI · Energy',
                'Each division keeps its own Salesforce org', this.idLoading ? 'wait' : 'good', 'Live org'),
            node('n2', '2', 'Informatica MDM', mdm && mdm.ok ? 'Golden company' : 'Golden company',
                this.mdmParent + (mdm && mdm.ms != null ? ' · ' + mdm.ms + ' ms' : ''),
                mdm && mdm.detail ? mdm.detail : 'Parent party ID rolls subsidiaries up to the firm',
                this.tgLoading ? 'wait' : mdm && !mdm.ok ? 'warn' : 'good', 'Stand-in, live call'),
            node('n3', '3', 'Data 360 identity resolution', 'Ruleset ' + (id.tunedRuleset || 'TGTN'),
                'Email + name with MDM parent' + (id.queryMs != null ? ' · ' + id.queryMs + ' ms' : ''),
                this.unifiedOk ? 'Exact email alone: ' + id.exactProfilesForBuyer + ' profiles' : (id.error || 'Resolving...'),
                this.idLoading ? 'wait' : this.unifiedOk ? 'good' : 'warn', 'Live org'),
            node('n4', '4', 'Unified profile', '1 buyer',
                this.unifiedOk ? this.shortId(id.unifiedId) : '...',
                this.unifiedOk ? id.tunedProfilesTotal + ' profiles from ' + id.sourceRecordsTotal + ' records' : 'Unified Individual',
                this.idLoading ? 'wait' : this.unifiedOk ? 'good' : 'warn', 'Live org'),
            node('n5', '5', 'Snowflake (zero copy)', snow && snow.ok ? 'Entitlements' : 'Entitlements',
                snow && snow.ms != null ? snow.ms + ' ms' : 'queried in place',
                snow && snow.detail ? snow.detail : 'Read-only, never copied',
                this.tgLoading ? 'wait' : snow && !snow.ok ? 'warn' : 'good', 'Stand-in, live call'),
            node('n6', '6', 'Trust Gate', tg.mode || '...',
                allowed + ' allowed · ' + held + ' held back',
                tg.gateMs != null ? 'Decided in Apex in ' + tg.gateMs + ' ms' : 'Verified + HIGH + fresh',
                this.tgLoading ? 'wait' : tg.mode === 'PERSONALIZED' ? 'good' : 'warn', 'Live org'),
            node('n7', '7', 'Agentforce', 'Platts SDR agent',
                'Grounded on ' + allowed + ' facts', 'Answers below, live',
                this.tgLoading ? 'wait' : 'good', 'Live org')
        ];
    }

    shortId(v) {
        return v && v.length > 14 ? v.substring(0, 6) + '…' + v.substring(v.length - 6) : v;
    }

    // ------------------------------------------------------------------ journeys across orgs (swimlanes)
    handleJourneyMode(e) { this.journeyMode = e.currentTarget.dataset.v; }
    handleJourneyView(e) { this.journeyView = e.currentTarget.dataset.v; }
    get modeBtns() {
        return [
            { v: 'maya', label: 'Maya', cls: 'seg' + (this.journeyMode === 'maya' ? ' seg-on' : '') },
            { v: 'group', label: 'Buying group', cls: 'seg' + (this.journeyMode === 'group' ? ' seg-on' : '') }
        ];
    }
    get viewBtns() {
        return [
            { v: 'before', label: 'Before: four strangers', cls: 'seg' + (this.journeyView === 'before' ? ' seg-on' : '') },
            { v: 'after', label: 'After: one journey', cls: 'seg' + (this.journeyView === 'after' ? ' seg-on' : '') }
        ];
    }
    get isGroup() { return this.journeyMode === 'group'; }
    get isAfter() { return this.journeyView === 'after'; }

    jx(days, shift) {
        // Piecewise time axis: recent days get more room, where the cross-org hand-offs happen.
        const stops = [[35, 200], [21, 380], [14, 470], [9, 560], [5, 650], [2, 740], [0, 960], [-3, 1080]];
        let x = stops[stops.length - 1][1];
        for (let i = 0; i < stops.length - 1; i++) {
            const [d0, x0] = stops[i], [d1, x1] = stops[i + 1];
            if (days <= d0 && days >= d1) { x = x0 + ((d0 - days) / (d0 - d1)) * (x1 - x0); break; }
        }
        if (days > 35) { x = 200; }
        return Math.round(x + (shift || 0));
    }
    get journey() {
        const laneY = {};
        const lanes = JOURNEY_LANES.map((l, i) => {
            laneY[l.code] = 48 + i * 64;
            return {
                key: l.code, name: l.name, y: laneY[l.code], ty: laneY[l.code] + 4,
                note: this.isAfter ? '' : 'sees 1 stranger, no history',
                band: 'band' + (i % 2 ? ' band-alt' : ''), by: laneY[l.code] - 32
            };
        });
        const after = this.isAfter;
        const shown = JOURNEYS.filter((j) => !j.group || this.isGroup);
        const pos = {};
        const nodes = [];
        const paths = [];
        const joins = [];
        shown.forEach((j) => {
            j.touches.filter((t) => after || !t.ahead).forEach((t) => {
                const x = this.jx(t.days, t.shift);
                const y = laneY[t.lane] + (j.group ? 14 : 0);
                pos[t.key] = { x, y };
                const confirmed = t.live && (this.tg && (this.tg.mode === t.needs || this.allowedOf(t.needs).length > 0));
                let sub = t.sub;
                if (!after && t.key === 'm6') { sub = 'agent treats her as new'; }
                nodes.push({
                    key: t.key, cx: x, cy: y, tx: x, ty1: y - 13, ty2: y + 22,
                    title: t.title, sub,
                    cls: 'jn jn-' + j.person + (confirmed && after ? ' jn-live' : '') + (t.ahead ? ' jn-ahead' : '') + (after ? '' : ' jn-off'),
                    r: confirmed ? 7 : 6
                });
            });
            if (after) {
                const ordered = j.touches.filter((t) => pos[t.key]).map((t) => ({ key: t.key, ...pos[t.key] })).sort((a, b) => a.x - b.x);
                ordered.forEach((p, i) => {
                    const q = ordered[i + 1];
                    if (!q) { return; }
                    const link = JOURNEY_LINKS.find((l) => (l.from === p.key && l.to === q.key) || (l.from === q.key && l.to === p.key));
                    paths.push({ key: 's' + p.key, d: 'M' + p.x + ' ' + p.y + ' L' + q.x + ' ' + q.y,
                        cls: link ? 'jlink' : 'jp jp-' + j.person });
                    if (link) {
                        const n = JOURNEY_LINKS.indexOf(link) + 1;
                        joins.push({ key: link.key, n: String(n), label: n + '. ' + link.label,
                            cx: Math.round((p.x + q.x) / 2), cy: Math.round((p.y + q.y) / 2),
                            ty: Math.round((p.y + q.y) / 2) + 4 });
                    }
                });
                if (this.isGroup) {
                    const last = ordered[ordered.length - 1];
                    paths.push({ key: 'c' + j.person, d: 'M' + last.x + ' ' + last.y + ' L1146 ' + last.y, cls: 'jp jp-' + j.person + ' jp-conv' });
                }
            }
        });
        const links = joins;
        const ticks = [[35, '5 wk ago'], [21, '3 wk'], [14, '2 wk'], [7, '1 wk'], [2, '2 days'], [0, 'Today'], [-3, 'Thu']]
            .map(([d, t]) => ({ key: 't' + d, x: this.jx(d), label: t }));
        return { lanes, nodes, paths, links, ticks, converge: after && this.isGroup };
    }
    get journeyJoins() { return this.isAfter ? this.journey.links : []; }
    get journeyCaption() {
        if (!this.isAfter) {
            return 'Today: each org holds its own record. The Energy agent sees a stranger, MI never hears about the Platts webinar, and two reps may call the same person.';
        }
        return this.isGroup
            ? 'Three people, four orgs, one account: every journey rolls up to the Northbridge golden record (MDM-1027), so each division sees the whole buying group.'
            : 'One person across four orgs. The green joins are what Salesforce adds: a routed opportunity, and identity resolution matching her personal and work emails.';
    }

    // ------------------------------------------------------------------ identity card
    get sources() {
        if (!this.unifiedOk) { return []; }
        return this.id.sources.map((s, i) => ({
            key: s.contactId || String(i),
            division: DIV_NAME[s.division] || s.division,
            cls: 'src src-' + (s.division || '').toLowerCase(),
            sourceKey: s.sourceKey || s.division + ' contact',
            email: s.email,
            joinedBy: s.joinedBy,
            joinCls: 'join ' + (s.joinedBy === 'Same email' ? 'join-email' : 'join-name'),
            mdm: s.mdmParent
        }));
    }
    get idError() { return !this.idLoading && this.id && !this.id.ok ? this.id.error : null; }

    // ------------------------------------------------------------------ scorecard (analytics panel)
    get scoreBars() {
        const id = this.id || {};
        const exactProfiles = id.exactProfilesTotal || SCORECARD.exact.profiles;
        const tunedProfiles = id.tunedProfilesTotal || SCORECARD.tuned.profiles;
        const max = id.sourceRecordsTotal || SCORECARD.sourceRecords;
        const bar = (key, label, value, of, cls, live) => ({
            key, label, value: value.toLocaleString(), cls,
            style: 'width:' + Math.max(4, Math.round((value / of) * 100)) + '%', live
        });
        return [
            bar('b0', 'Source records', max, max, 'bar bar-src', !!id.sourceRecordsTotal),
            bar('b1', 'Exact email', exactProfiles, max, 'bar bar-exact', !!id.exactProfilesTotal),
            bar('b2', 'Tuned (email + name + MDM)', tunedProfiles, max, 'bar bar-tuned', !!id.tunedProfilesTotal),
            bar('b3', 'Real people (ground truth)', SCORECARD.people, max, 'bar bar-truth', false)
        ];
    }
    get scoreLive() { return this.id && this.id.ok ? 'Live profile counts from Data 360 SQL' : 'Measured 12 Dec 2026'; }
    get gauges() {
        const g = (key, label, a, b, fmt) => ({
            key, label, a: fmt(a), b: fmt(b),
            styleA: 'width:' + Math.round(a * 100) + '%', styleB: 'width:' + Math.round(b * 100) + '%'
        });
        const pct = (v) => (v * 100).toFixed(1) + '%';
        return [
            g('g1', 'Recall: same person found', SCORECARD.exact.recall, SCORECARD.tuned.recall, pct),
            g('g2', 'Precision: no strangers merged', SCORECARD.exact.precision, SCORECARD.tuned.precision, pct)
        ];
    }
    get scorecard() { return SCORECARD; }

    // ------------------------------------------------------------------ relationship map
    get divisionMap() {
        const ents = this.allowedOf('Active subscription');
        const opps = this.allowedOf('Open opportunity');
        const chats = this.allowedOf('Recent conversation');
        return DIVISIONS.map((d) => {
            const items = [];
            ents.filter((e) => e.division === d.code).forEach((e) => items.push({ k: 'e' + e.value, t: e.value, s: 'Active subscription' }));
            opps.filter((e) => e.division === d.code).forEach((e) => items.push({ k: 'o' + e.value, t: e.value, s: 'Open opportunity' }));
            chats.filter((e) => e.division === d.code).forEach((e) => items.push({ k: 'c' + e.value, t: 'Piper chat, qualified', s: e.value }));
            const state = items.length ? (ents.some((e) => e.division === d.code) ? 'Customer' : 'Engaged') : 'Whitespace';
            return {
                key: d.code, name: d.name, items, state,
                cls: 'div div-' + state.toLowerCase(),
                empty: items.length === 0,
                isSite: d.code === this.site
            };
        });
    }

    get activity() {
        const live = this.allowedOf('Recent conversation').map((e, i) => ({
            key: 'l' + i, division: DIV_NAME[e.division] || e.division, when: (e.value.match(/(\d+) days ago/) || [])[0] || 'Recent',
            what: 'Piper chat: ' + e.value.replace(/, \d+ days ago/, ''), tag: 'Live', tagCls: 'tag tag-fact',
            dot: 'dot dot-' + (e.division || '').toLowerCase()
        }));
        const extra = EXTRA_ACTIVITY.map((a) => ({
            ...a, division: DIV_NAME[a.division] || a.division, tagCls: 'tag tag-synth',
            dot: 'dot dot-' + a.division.toLowerCase()
        }));
        return [extra[0], ...live, ...extra.slice(1)];
    }
    get committee() { return COMMITTEE.map((c) => ({ ...c, key: c.initials, division: DIV_NAME[c.division] })); }

    // ------------------------------------------------------------------ trust gate card
    allowedOf(label) {
        return (this.tg && this.tg.allowed ? this.tg.allowed : []).filter((a) => a.label === label);
    }
    get allowed() {
        return (this.tg && this.tg.allowed ? this.tg.allowed : []).map((a, i) => ({
            ...a, key: 'a' + i,
            sub: [a.label, a.division ? DIV_NAME[a.division] : null, a.note].filter((x) => x).join(' · ')
        }));
    }
    get heldBack() {
        return (this.tg && this.tg.heldBack ? this.tg.heldBack : []).map((h, i) => ({
            ...h, key: 'h' + i, divisionName: h.division ? DIV_NAME[h.division] : 'All',
            cls: 'held' + (h.division === 'RATINGS' ? ' held-firewall' : '')
        }));
    }
    get repOnly() {
        return (this.tg && this.tg.repOnly ? this.tg.repOnly : []).map((r, i) => ({ ...r, key: 'r' + i }));
    }
    get hasRepOnly() { return this.repOnly.length > 0; }
    get reasons() { return this.tg && this.tg.reasons ? this.tg.reasons.join(' · ') : ''; }
    get leakChip() {
        if (!this.tg || !this.tg.ok) { return null; }
        return this.tg.leakedValues + ' of ' + this.tg.heldBackValues + ' held-back values reached the agent';
    }
    get leakCls() { return 'chip ' + (this.tg && this.tg.leakedValues === 0 ? 'chip-good' : 'chip-risk'); }
    get tgError() { return !this.tgLoading && this.tg && !this.tg.ok ? this.tg.error : null; }
    get sourceLabel() { return this.tg && this.tg.source === 'DataGraph' ? 'Data 360 data graph' : 'Boundary service (data graph stand-in)'; }

    // ------------------------------------------------------------------ agent
    handleDraft(e) { this.draft = e.target.value; }
    handleKey(e) { if (e.key === 'Enter') { this.send(this.draft); } }
    handleSend() { this.send(this.draft); }
    handlePreset(e) {
        const p = PRESETS.find((x) => x.key === e.currentTarget.dataset.key);
        if (p) { this.send(p.text); }
    }
    handleReset() { this.turns = []; this.sessionId = null; }

    async send(text) {
        if (!text || this.asking) { return; }
        this.asking = true;
        this.draft = '';
        const turn = { key: 't' + Date.now(), q: text, a: null, ms: null, error: null, scan: null, scanCls: 'chip chip-dark', pending: true };
        this.turns = [...this.turns, turn];
        try {
            const r = await askAgent({ message: text, sessionId: this.sessionId });
            if (r.ok) {
                this.sessionId = r.sessionId;
                turn.a = r.reply;
                turn.ms = r.ms;
            } else {
                turn.error = r.error;
            }
        } catch (e) {
            turn.error = this.msg(e);
        }
        turn.pending = false;
        this.turns = [...this.turns];
        this.asking = false;
        if (turn.a) {
            try {
                const s = await scanReply({ reply: turn.a, email: this.email, site: this.site });
                turn.scan = s.ok
                    ? (s.found.length === 0 ? 'Checked ' + s.checked + ' held-back values: none in this reply'
                                            : s.found.length + ' held-back value(s) found in reply')
                    : 'Leak check unavailable: ' + s.error;
                turn.scanCls = 'chip ' + (s.ok && s.found.length === 0 ? 'chip-good' : s.ok ? 'chip-risk' : 'chip-dark');
            } catch (e) {
                turn.scan = 'Leak check unavailable';
            }
            this.turns = [...this.turns];
        }
    }
    get hasTurns() { return this.turns.length > 0; }
    get sendDisabled() { return this.asking || !this.draft; }

    msg(e) {
        return (e && e.body && e.body.message) || (e && e.message) || String(e);
    }
}
