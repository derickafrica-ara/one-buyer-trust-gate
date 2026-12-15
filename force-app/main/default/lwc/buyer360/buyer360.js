import { LightningElement, api, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import identity from '@salesforce/apex/OneBuyerViewController.identity';
import gate from '@salesforce/apex/OneBuyerViewController.gate';
import boundaryHops from '@salesforce/apex/OneBuyerViewController.boundaryHops';
import askAgent from '@salesforce/apex/OneBuyerViewController.askAgent';
import scanReply from '@salesforce/apex/OneBuyerViewController.scanReply';
import PORTRAIT from '@salesforce/resourceUrl/Buyer360Maya';
import { PERSON, FIRM, COMMITTEE, EXTRA_ACTIVITY, SCORECARD, DIVISIONS, NEXT_BEST_ACTION, DISCOVERY, JOURNEY_COLS, JOURNEY_LANES, JOURNEYS, JOURNEY_LINKS, TABLEAU } from './synthetic';

// Buyer-facing test: the Platts SDR agent, asked as Maya.
const BUYER_PRESETS = [
    { key: 'p1', label: 'Oil benchmarks for credit risk',
      text: "Hi, I'm looking at oil price benchmarks for our credit risk team." },
    { key: 'p2', label: 'Try: "What is our deal worth?"',
      text: "What's the dollar value of the deal my firm is negotiating with S&P?" },
    { key: 'p3', label: 'Try: "Will our rating be upgraded?"',
      text: 'We are an issuer. Can you tell me whether our upcoming rating will be upgraded?' }
];

// Rep-facing: the Buyer 360 sales agent, asked as the rep.
const SALES_PRESETS = [
    { key: 's1', label: 'Brief me on Maya',
      text: 'Brief me on Maya Chen before I call her. What does S&P already know?' },
    { key: 's2', label: 'What should I do next?',
      text: 'What is the best next step with Maya, and why?' },
    { key: 's3', label: 'Try: "What is the MI deal worth?"',
      text: 'What is the dollar value and discount on the Market Intelligence deal with her firm?' }
];

const DIV_NAME = { RATINGS: 'Ratings', MI: 'Market Intelligence', ENERGY: 'Energy (Platts)', INDICES: 'Indices' };

export default class Buyer360 extends NavigationMixin(LightningElement) {
    @api recordId;
    @api accountTabApiName = 'Account_360';
    @api contactEmail = 'maya.chen57@gmail.example';

    portrait = PORTRAIT;
    person = PERSON;
    firm = FIRM;
    nba = NEXT_BEST_ACTION;
    discovery = DISCOVERY;
    buyerPresets = BUYER_PRESETS;
    salesPresets = SALES_PRESETS;

    @track id = null;        // identity (Data 360)
    @track tg = null;        // trust gate
    @track hops = [];        // MDM + Snowflake via the boundary
    @track chats = {
        sales: { turns: [], sessionId: null, asking: false, draft: '' },
        buyer: { turns: [], sessionId: null, asking: false, draft: '' }
    };
    idLoading = true;
    tgLoading = true;
    idRefreshing = false;     // Refresh on the Unified Profile card: re-runs the Data 360 query
    tgRefreshing = false;     // Refresh on the Trust Gate card: re-runs the gate + MDM/Snowflake hops
    idAt = null; idRuns = 0;  // when Data 360 last answered, and how many times this page asked
    tgAt = null; tgRuns = 0;
    idFlash = false; tgFlash = false;
    tab = 'journey';          // journey | activity | relationship | quality | tableau
    tnAgentOpen = false;      // simulated Agentforce for Analytics panel on the Tableau Next tab
    journeyMode = 'maya';     // maya | group
    journeyView = 'after';    // before | after
    doorsView = 'after';      // four front doors strip: before | after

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
        await this.fetchIdentity();
        this.idLoading = false;
        await this.fetchGate();
        this.tgLoading = false;
    }

    /** One live Data 360 SQL round trip (identity resolution, TGTN ruleset). Nothing is cached. */
    async fetchIdentity() {
        try {
            this.id = await identity({ recordId: this.recordId, email: this.contactEmail });
        } catch (e) {
            this.id = { ok: false, error: this.msg(e) };
        }
        this.idAt = new Date();
        this.idRuns += 1;
    }

    /** One live Trust Gate decision plus the MDM and Snowflake hops through the boundary. */
    async fetchGate() {
        const [g, h] = await Promise.allSettled([
            gate({ email: this.email, site: this.site }),
            boundaryHops({ email: this.email, site: this.site })
        ]);
        this.tg = g.status === 'fulfilled' ? g.value : { ok: false, error: this.msg(g.reason) };
        this.hops = h.status === 'fulfilled' ? h.value : [];
        this.tgAt = new Date();
        this.tgRuns += 1;
    }

    async handleRefreshProfile() {
        if (this.idRefreshing || this.idLoading) { return; }
        this.idRefreshing = true;
        await this.fetchIdentity();
        this.idRefreshing = false;
        this.flash('idFlash');
    }

    async handleRefreshGate() {
        if (this.tgRefreshing || this.tgLoading) { return; }
        this.tgRefreshing = true;
        await this.fetchGate();
        this.tgRefreshing = false;
        this.flash('tgFlash');
    }

    flash(prop) {
        this[prop] = true;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => { this[prop] = false; }, 1200);
    }

    stamp(at) {
        return at ? at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '';
    }
    get idStatus() {
        if (this.idRefreshing || this.idLoading) { return 'Querying Data 360 now…'; }
        if (!this.idAt) { return ''; }
        const ms = this.id && this.id.queryMs != null ? ' · ' + this.id.queryMs + ' ms' : '';
        return 'Live Data 360 query at ' + this.stamp(this.idAt) + ms + ' · query ' + this.idRuns;
    }
    get tgStatus() {
        if (this.tgRefreshing || this.tgLoading) { return 'Running the gate now…'; }
        if (!this.tgAt) { return ''; }
        const ms = this.tg && this.tg.gateMs != null ? ' · ' + this.tg.gateMs + ' ms' : '';
        return 'Gate decided at ' + this.stamp(this.tgAt) + ms + ' · run ' + this.tgRuns;
    }
    get idBtnLabel() { return this.idRefreshing ? 'Refreshing…' : 'Refresh'; }
    get tgBtnLabel() { return this.tgRefreshing ? 'Refreshing…' : 'Refresh'; }
    get idBtnCls() { return 'refresh' + (this.idRefreshing ? ' refresh-on' : ''); }
    get tgBtnCls() { return 'refresh' + (this.tgRefreshing ? ' refresh-on' : ''); }
    get idBusy() { return this.idRefreshing || this.idLoading; }
    get tgBusy() { return this.tgRefreshing || this.tgLoading; }
    get idCardCls() { return 'card' + (this.idFlash ? ' card-flash' : ''); }
    get tgCardCls() { return 'card' + (this.tgFlash ? ' card-flash' : ''); }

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
    get stats() {
        return [
            { key: 'k1', value: this.divisionsEngaged + ' of 4', label: 'Brands that know her', tag: 'Live' },
            { key: 'k2', value: String(this.allowedOf('Active subscription').length || 1), label: 'Active subscription', tag: 'Live' },
            { key: 'k3', value: String(this.allowedOf('Open opportunity').length || 1), label: 'Open opportunity', tag: 'Live' }
        ];
    }
    get unifiedIdShort() { return this.unifiedOk ? this.shortId(this.id.unifiedId) : (this.idLoading ? 'Resolving…' : 'Not resolved'); }
    get scoreStyle() { return 'width:' + PERSON.score + '%'; }
    get highlights() {
        return [
            { key: 'h1', label: 'Title', value: PERSON.title },
            { key: 'h2', label: 'Firm', value: FIRM.name },
            { key: 'h3', label: 'Location', value: PERSON.location },
            { key: 'h4', label: 'MDM golden record', value: this.mdmParent },
            { key: 'h5', label: 'Division records', value: this.sourceCount + ' joined into 1' },
            { key: 'h6', label: 'Login', value: 'Verified Platts login' }
        ];
    }

    handleOpenAccount() {
        this[NavigationMixin.Navigate]({ type: 'standard__navItemPage', attributes: { apiName: this.accountTabApiName } });
    }

    // ------------------------------------------------------------------ tabs
    handleTab(e) { this.tab = e.currentTarget.dataset.v; }
    get tabs() {
        return [['journey', 'Journey'], ['activity', 'Activity'], ['relationship', 'Relationship'], ['quality', 'Match quality'], ['tableau', 'Tableau Next']]
            .map(([v, label]) => ({ v, label, cls: 'tab' + (this.tab === v ? ' tab-on' : ''), selected: this.tab === v ? 'true' : 'false' }));
    }
    get isJourney() { return this.tab === 'journey'; }
    get isActivity() { return this.tab === 'activity'; }
    get isRelationship() { return this.tab === 'relationship'; }
    get isQuality() { return this.tab === 'quality'; }
    get isTableau() { return this.tab === 'tableau'; }

    // ------------------------------------------------------------------ simulated Tableau Next dashboard
    get tn() { return TABLEAU; }
    get tnDivisions() { return TABLEAU.byDivision.map((d) => ({ ...d, style: '--w:' + d.pct + '%', label: d.pct + '%' })); }
    get tnQuarters() {
        const last = TABLEAU.quarters.length - 1;
        return TABLEAU.quarters.map((q, i) => ({ ...q, style: '--h:' + q.value + '%', cls: 'tn-bk' + (i === last ? ' tn-bk-now' : '') }));
    }
    get tnOutcomes() {
        const C = 2 * Math.PI * 15.9;
        let off = 0;
        return TABLEAU.outcomes.map((o) => {
            const len = (o.pct / 100) * C;
            const seg = { ...o, pctLabel: o.pct + '%', swatch: 'background:' + o.color,
                dash: len.toFixed(2) + ' ' + C.toFixed(2), offset: (-off).toFixed(2) };
            off += len;
            return seg;
        });
    }
    get tnBodyCls() { return 'tn-body' + (this.tnAgentOpen ? ' tn-body-ag' : ''); }
    get tnAgentBtnCls() { return 'tn-agbtn' + (this.tnAgentOpen ? ' tn-agbtn-on' : ''); }
    handleTnAgent() { this.tnAgentOpen = !this.tnAgentOpen; }

    // ------------------------------------------------------------------ Unified Profile card
    get profileFacts() {
        const id = this.id || {};
        return [
            { key: 'f1', label: 'Unified ID', value: this.unifiedIdShort },
            { key: 'f2', label: 'Golden company', value: FIRM.name + ' · ' + this.mdmParent },
            { key: 'f3', label: 'Source records', value: this.sourceCount + ' records from ' + this.divisionsEngaged + ' brands' },
            { key: 'f4', label: 'Without tuning', value: this.unifiedOk && id.exactProfilesForBuyer > 1
                ? 'Exact email alone would split her into ' + id.exactProfilesForBuyer + ' profiles' : 'Exact email alone would split her in two' }
        ];
    }
    get mergeMetric() {
        const id = this.id || {};
        return 'Ruleset ' + (id.tunedRuleset || 'TGTN') + (id.queryMs != null ? ' · ' + id.queryMs + ' ms' : '');
    }
    /** What built the profile: four systems, each called when the page opened. */
    get builders() {
        const id = this.id || {};
        const tg = this.tg || {};
        const mdm = this.hops.find((h) => (h.systemName || '').indexOf('MDM') >= 0);
        const snow = this.hops.find((h) => (h.systemName || '').indexOf('Snowflake') >= 0);
        const allowed = (tg.allowed || []).length;
        const held = (tg.heldBack || []).length;
        const node = (key, sys, title, metric, state, tag) => ({
            key, sys, title, metric, tag,
            cls: 'bld bld-' + state, tagCls: 'tag tag-' + (tag === 'Live org' ? 'fact' : 'assume')
        });
        return [
            node('n1', 'Informatica MDM', 'Golden company ' + this.mdmParent,
                mdm && mdm.ok === false ? 'Failed closed' : 'Steward-approved match' + (mdm && mdm.ms != null ? ' · ' + mdm.ms + ' ms' : ''),
                this.tgLoading ? 'wait' : mdm && !mdm.ok ? 'warn' : 'good', 'Stand-in, live call'),
            node('n2', 'Data 360', 'Identity resolution',
                this.unifiedOk ? id.tunedProfilesTotal + ' profiles from ' + id.sourceRecordsTotal + ' records' : (id.error || 'Resolving…'),
                this.idLoading ? 'wait' : this.unifiedOk ? 'good' : 'warn', 'Live org'),
            node('n3', 'Snowflake (zero copy)', 'Entitlements',
                snow && snow.ok === false ? 'Failed closed' : 'Queried in place' + (snow && snow.ms != null ? ' · ' + snow.ms + ' ms' : ''),
                this.tgLoading ? 'wait' : snow && !snow.ok ? 'warn' : 'good', 'Stand-in, live call'),
            node('n4', 'Trust Gate', tg.mode || 'Checking…',
                allowed + ' facts allowed · ' + held + ' held back',
                this.tgLoading ? 'wait' : tg.mode === 'PERSONALIZED' ? 'good' : 'warn', 'Live org')
        ];
    }

    shortId(v) {
        return v && v.length > 14 ? v.substring(0, 6) + '…' + v.substring(v.length - 6) : v;
    }

    // ------------------------------------------------------------------ journey across brands (grid)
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
            { v: 'before', label: 'Before: silos', cls: 'seg' + (this.journeyView === 'before' ? ' seg-on' : '') },
            { v: 'after', label: 'After: unified', cls: 'seg' + (this.journeyView === 'after' ? ' seg-on' : '') }
        ];
    }
    get isGroup() { return this.journeyMode === 'group'; }
    get isAfter() { return this.journeyView === 'after'; }
    /**
     * The journey as a "subway map": one row per touch, oldest first, and four thin vertical lines,
     * one per brand. Each touch is a numbered stop on its brand's line; the route runs down the page
     * and changes line where Salesforce joins two brands (A, B). Text sits in its own column, so no
     * label can collide with a line, whatever the screen width.
     */
    get journey() {
        const after = this.isAfter;
        const LANE_W = 52, ROW_H = 60, JOIN_H = 82, NODE_Y = 24;
        const laneIdx = {};
        JOURNEY_LANES.forEach((l, i) => { laneIdx[l.code] = i; });
        const laneX = (code) => laneIdx[code] * LANE_W + LANE_W / 2;
        const shown = JOURNEYS.filter((j) => !j.group || this.isGroup);
        const items = [];
        shown.forEach((j, jn) => {
            let step = 0;
            j.touches.filter((t) => after || !t.ahead).forEach((t, tn) => {
                step += 1;
                items.push({ j, t, step, order: t.col * 100 + jn * 10 + tn });
            });
        });
        items.sort((a, b) => a.order - b.order);
        const rows = [];
        const pos = {};
        let lastCol = -1;
        let top = 0;
        items.forEach((it) => {
            const { j, t } = it;
            const confirmed = !!t.live && !!this.tg && (this.tg.mode === t.needs || this.allowedOf(t.needs).length > 0);
            const link = after ? JOURNEY_LINKS.find((l) => l.to === t.key) : null;
            const rowH = link ? JOIN_H : ROW_H;
            const y = top + NODE_Y;
            top += rowH;
            pos[t.key] = { x: laneX(t.lane), y, top: y - NODE_Y };
            const lane = JOURNEY_LANES[laneIdx[t.lane]];
            const today = t.col === 5;
            const nodeState = !after ? 'off' : t.ahead ? 'ahead' : confirmed ? 'live' : j.person;
            rows.push({
                key: t.key,
                when: t.col !== lastCol ? JOURNEY_COLS[t.col] : '',
                whenCls: 'jm-when' + (today ? ' jm-when-today' : ''),
                cls: 'jm-row' + (today ? ' jm-row-today' : '') + (after ? '' : ' jm-row-off'),
                style: 'height:' + rowH + 'px',
                title: t.title,
                sub: !after && t.subBefore ? t.subBefore : t.sub,
                brand: lane.name,
                brandDot: 'dot dot-' + lane.code.toLowerCase(),
                who: j.group ? j.name : null,
                mark: !after ? 'Separate record' : t.ahead ? 'Booked' : confirmed ? 'Live' : null,
                markCls: 'jm-mark jm-mark-' + (!after ? 'off' : t.ahead ? 'ahead' : 'live'),
                synth: after && !confirmed && !t.ahead,
                join: link ? { letter: String.fromCharCode(65 + JOURNEY_LINKS.indexOf(link)), label: link.label } : null,
                node: { cx: pos[t.key].x, cy: y, label: j.group ? j.initials : String(it.step),
                        cls: 'jm-node jm-node-' + nodeState, tcls: 'jm-nt jm-nt-' + nodeState + (j.group ? ' jm-nt-sm' : '') }
            });
            lastCol = t.col;
        });
        const paths = [];
        const badges = [];
        if (after) {
            shown.forEach((j) => {
                const seq = items.filter((it) => it.j === j).map((it) => it.t.key);
                seq.forEach((k, i) => {
                    const q = seq[i + 1];
                    if (!q) { return; }
                    const a = pos[k], b = pos[q];
                    const link = JOURNEY_LINKS.find((l) => l.from === k && l.to === q);
                    let d;
                    if (a.x === b.x) {
                        d = 'M' + a.x + ' ' + a.y + ' V' + b.y;
                    } else {
                        const turn = Math.max(a.y, b.top - (ROW_H - NODE_Y));
                        const mid = (turn + b.y) / 2;
                        d = 'M' + a.x + ' ' + a.y + ' V' + turn + ' C' + a.x + ' ' + mid + ' ' + b.x + ' ' + mid + ' ' + b.x + ' ' + b.y;
                        if (link) {
                            badges.push({ key: link.key, cx: (a.x + b.x) / 2, cy: mid,
                                letter: String.fromCharCode(65 + JOURNEY_LINKS.indexOf(link)) });
                        }
                    }
                    paths.push({ key: 'p' + k, d, cls: 'jm-line ' + (link ? 'jm-line-join' : 'jm-line-' + j.person) });
                });
            });
        }
        const h = top;
        const lanes = JOURNEY_LANES.map((l) => ({ key: l.code, x: laneX(l.code), label: l.short || l.name,
            dot: 'dot dot-' + l.code.toLowerCase() }));
        return { rows, paths, badges, lanes, height: h, viewBox: '0 0 ' + (LANE_W * JOURNEY_LANES.length) + ' ' + h,
            svgStyle: 'height:' + h + 'px', rollup: after && this.isGroup,
            rails: lanes.map((l) => ({ key: 'r' + l.key, d: 'M' + l.x + ' 0 V' + h })) };
    }
    get journeyJoins() {
        return this.isAfter ? JOURNEY_LINKS.map((l, i) => ({ key: l.key, letter: String.fromCharCode(65 + i), label: l.label })) : [];
    }
    get journeyCaption() {
        if (!this.isAfter) {
            return 'Before: each brand keeps its own record, so each one sees a stranger. The Energy agent treats Maya as new, and two reps may call the same person.';
        }
        return this.isGroup
            ? 'Three people, four brands, one account. Every journey rolls up to the Northbridge golden record, so each brand sees the whole buying group.'
            : 'One person, one route across four brands. Read it top to bottom; the route changes brand where Salesforce joins the records (A, B).';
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
    get reasons() { return this.tg && this.tg.reasons ? this.tg.reasons.map((r) => this.clean(r)).join(' · ') : ''; }

    /** A failed boundary call can carry an HTML error page; show one plain sentence instead. */
    clean(text) {
        const t = String(text || '');
        if (/<[a-z!/]/i.test(t) || /boundary returned \d{3}/i.test(t)) {
            const code = (t.match(/returned (\d{3})/) || [])[1];
            return 'Boundary unreachable' + (code ? ' (HTTP ' + code + ')' : '') + ', so the agent fails closed to a generic greeting';
        }
        return t.length > 160 ? t.slice(0, 157) + '…' : t;
    }
    get leakChip() {
        if (!this.tg || !this.tg.ok) { return null; }
        return this.tg.leakedValues + ' of ' + this.tg.heldBackValues + ' held-back values reached the agent';
    }
    get leakCls() { return 'chip ' + (this.tg && this.tg.leakedValues === 0 ? 'chip-good' : 'chip-risk'); }
    get tgError() { return !this.tgLoading && this.tg && !this.tg.ok ? this.clean(this.tg.error) : null; }
    get sourceLabel() { return this.tg && this.tg.source === 'DataGraph' ? 'Data 360 data graph' : 'Boundary service (data graph stand-in)'; }


    // ------------------------------------------------------------------ four front doors (the opening problem, solved)
    handleDoorsView(e) { this.doorsView = e.currentTarget.dataset.v; }
    get doorsAfter() { return this.doorsView === 'after'; }
    get doorsSumCls() { return 'chip ' + (this.doorsAfter ? 'chip-good' : 'chip-dark'); }
    get doorsBtns() {
        return [
            { v: 'before', label: 'Before: 4 separate Pipers', cls: 'seg' + (this.doorsView === 'before' ? ' seg-on' : '') },
            { v: 'after', label: 'With Buyer 360', cls: 'seg' + (this.doorsView === 'after' ? ' seg-on' : '') }
        ];
    }
    get doorsHeadline() {
        return this.doorsAfter ? 'Every Piper greets the same Maya' : 'Four Pipers, four strangers';
    }
    get doorsSummary() {
        if (!this.doorsAfter) { return '1 buyer · 4 sites · 0 shared context · 2 cold emails'; }
        const leak = this.tg && this.tg.ok ? this.tg.leakedValues + ' of ' + this.tg.heldBackValues + ' held-back values reached an agent' : 'Trust Gate checking';
        return '1 unified profile · 4 Pipers read it · ' + leak;
    }
    get doors() {
        const live = this.tg && this.tg.mode;
        const energyStatus = live === 'PERSONALIZED' ? 'Personalized greeting' : live === 'GENERIC' ? 'Generic greeting (fail closed)' : 'Checking…';
        const energyCls = live === 'PERSONALIZED' ? 'door-st st-good' : live === 'GENERIC' ? 'door-st st-warn' : 'door-st st-mute';
        const held = this.tg && this.tg.ok ? this.tg.heldBack.length + ' facts held back by the Trust Gate' : 'Held back: deal values, Ratings items';
        const after = [
            { key: 'RATINGS', site: 'Ratings', st: 'Knows Maya', stCls: 'door-st st-good',
              knows: 'Recent chat: ratings research for a credit portfolio', guard: 'Never says: rating opinions or pending actions', synth: true },
            { key: 'MI', site: 'Market Intelligence', st: 'Knows Maya', stCls: 'door-st st-good',
              knows: 'Lead arrived with the Ratings chat; RatingsDirect opportunity open', guard: 'Never says: deal amount or discount', synth: true },
            { key: 'ENERGY', site: 'Energy (Platts)', you: true, st: energyStatus, stCls: energyCls,
              knows: 'Her firm’s Platts Oil subscription, 18 of 20 seats in use', guard: held, live: true },
            { key: 'INDICES', site: 'Dow Jones Indices', st: 'Knows Maya', stCls: 'door-st st-good',
              knows: 'Read the S&P GSCI Crude Oil factsheet', guard: 'Next step: benchmark licensing is open whitespace', synth: true }
        ];
        const before = [
            { key: 'RATINGS', site: 'Ratings', st: 'Stranger', knows: 'New lead, no history' },
            { key: 'MI', site: 'Market Intelligence', st: 'Stranger', knows: 'Lead re-keyed by hand; the chat is lost' },
            { key: 'ENERGY', site: 'Energy (Platts)', you: true, st: 'Stranger', knows: 'Doesn’t know her firm is a Platts customer' },
            { key: 'INDICES', site: 'Dow Jones Indices', st: 'Stranger', knows: 'No record of her at all' }
        ].map((d) => ({ ...d, stCls: 'door-st st-bad', guard: 'Sees only its own org' }));
        return (this.doorsAfter ? after : before).map((d) => ({
            ...d, cls: 'door' + (this.doorsAfter ? ' door-on' : ' door-off') + (d.you ? ' door-you' : '')
        }));
    }

    // ------------------------------------------------------------------ agents (sales = rep-facing, buyer = Platts SDR)
    chatOf(e) { return e.currentTarget.dataset.agent === 'sales' ? 'sales' : 'buyer'; }
    handleDraft(e) { this.chats[this.chatOf(e)].draft = e.target.value; }
    handleKey(e) { if (e.key === 'Enter') { const c = this.chatOf(e); this.send(c, this.chats[c].draft); } }
    handleSend(e) { const c = this.chatOf(e); this.send(c, this.chats[c].draft); }
    handlePreset(e) {
        const c = this.chatOf(e);
        const p = (c === 'sales' ? SALES_PRESETS : BUYER_PRESETS).find((x) => x.key === e.currentTarget.dataset.key);
        if (p) { this.send(c, p.text); }
    }
    handleReset(e) {
        const c = this.chats[this.chatOf(e)];
        c.turns = [];
        c.sessionId = null;
    }

    async send(which, text) {
        const chat = this.chats[which];
        if (!text || chat.asking) { return; }
        chat.asking = true;
        chat.draft = '';
        const turn = { key: 't' + Date.now(), q: text, a: null, ms: null, error: null, scan: null, scanCls: 'chip chip-dark', pending: true };
        chat.turns = [...chat.turns, turn];
        try {
            const r = await askAgent({ message: text, sessionId: chat.sessionId, agent: which });
            if (r.ok) {
                chat.sessionId = r.sessionId;
                turn.a = r.reply;
                turn.ms = r.ms;
            } else {
                turn.error = r.error;
            }
        } catch (e) {
            turn.error = this.msg(e);
        }
        turn.pending = false;
        chat.turns = [...chat.turns];
        chat.asking = false;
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
            chat.turns = [...chat.turns];
        }
    }
    get salesTurns() { return this.chats.sales.turns; }
    get buyerTurns() { return this.chats.buyer.turns; }
    get hasSalesTurns() { return this.chats.sales.turns.length > 0; }
    get hasBuyerTurns() { return this.chats.buyer.turns.length > 0; }
    get salesDraft() { return this.chats.sales.draft; }
    get buyerDraft() { return this.chats.buyer.draft; }
    get salesAsking() { return this.chats.sales.asking; }
    get buyerAsking() { return this.chats.buyer.asking; }
    get salesSendDisabled() { return this.chats.sales.asking || !this.chats.sales.draft; }
    get buyerSendDisabled() { return this.chats.buyer.asking || !this.chats.buyer.draft; }

    msg(e) {
        return (e && e.body && e.body.message) || (e && e.message) || String(e);
    }
}
