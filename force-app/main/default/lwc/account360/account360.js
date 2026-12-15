import { LightningElement, api } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import identity from '@salesforce/apex/OneBuyerViewController.identity';
import PORTRAIT from '@salesforce/resourceUrl/Buyer360Maya';
import { ACCOUNT, DIVS, PEOPLE, COVERAGE, ACTIONS, POLICY } from './accountData';

// Fixed geometry for the unification map, so the connecting lines need no DOM measuring.
const GROUP_H = 30;   // org header row
const REC_H = 44;     // one division record
const MID_W = 120;    // width of the line column

const RULE = {
    email: { label: 'Same email', cls: 'email' },
    name: { label: 'Name + MDM parent', cls: 'name' },
    single: { label: 'One record', cls: 'single' }
};

/**
 * Account 360: every Northbridge person S&P knows, which division org (and which Piper) each record
 * came from, and how Data 360 identity resolution folded 14 records into 9 people. Synthetic data,
 * except Maya's three records, which the page confirms live from Data 360.
 */
export default class Account360 extends NavigationMixin(LightningElement) {
    @api contactEmail = 'maya.chen57@gmail.example';
    @api buyerTabApiName = 'Buyer_360';

    account = ACCOUNT;
    actionsList = ACTIONS;
    policy = POLICY;
    portrait = PORTRAIT;
    sel = null;
    view = 'after';
    live = null;

    connectedCallback() {
        identity({ recordId: null, email: this.contactEmail })
            .then((r) => { this.live = r; })
            .catch(() => { this.live = { ok: false }; });
    }

    get liveOk() { return !!(this.live && this.live.ok); }
    get liveLabel() {
        if (!this.live) { return 'Checking Maya in Data 360…'; }
        return this.liveOk
            ? 'Maya’s 3 records confirmed live in Data 360' + (this.live.queryMs != null ? ' · ' + this.live.queryMs + ' ms' : '')
            : 'Data 360 not reachable: showing the synthetic records';
    }
    get liveCls() { return 'chip ' + (this.liveOk ? 'chip-good' : 'chip-dark'); }

    // ------------------------------------------------------------ header + KPIs
    get fields() {
        const a = ACCOUNT;
        return [
            { key: 'f1', label: 'Type', value: a.type },
            { key: 'f2', label: 'Assets', value: a.aum + ' under management' },
            { key: 'f3', label: 'Offices', value: a.hq + ' HQ · ' + a.offices },
            { key: 'f4', label: 'MDM golden record', value: a.mdm },
            { key: 'f5', label: 'Relationship', value: a.since },
            { key: 'f6', label: 'Tier', value: a.tier }
        ];
    }
    get recordCount() { return PEOPLE.reduce((n, p) => n + p.recs.length, 0); }
    get kpis() {
        const multi = PEOPLE.filter((p) => new Set(p.recs.map((r) => r.div)).size > 1).length;
        const piper = PEOPLE.reduce((n, p) => n + p.recs.filter((r) => r.piper).length, 0);
        return [
            { key: 'k1', value: this.recordCount + ' → ' + PEOPLE.length, label: 'Division records → real people', note: 'Data 360 identity resolution' },
            { key: 'k2', value: String(multi), label: 'People known to 2+ divisions', note: 'Invisible when each org works alone' },
            { key: 'k3', value: piper + ' of ' + this.recordCount, label: 'Records that arrived through Piper', note: 'Every chat lands in one profile' },
            { key: 'k4', value: '2', label: 'Divisions where Northbridge is a customer', note: 'Energy since 2016, MI since 2021' },
            { key: 'k5', value: '1', label: 'Division still whitespace', note: 'Indices: 2 people asked about licensing', cls: 'kpi kpi-white' }
        ].map((k) => ({ cls: 'kpi', ...k }));
    }

    // ------------------------------------------------------------ unification map
    handleView(e) { this.view = e.currentTarget.dataset.v; }
    get after() { return this.view === 'after'; }
    get viewBtns() {
        return [
            { v: 'before', label: 'Before: 4 separate orgs', cls: 'seg' + (this.view === 'before' ? ' seg-on' : '') },
            { v: 'after', label: 'With Data 360', cls: 'seg' + (this.view === 'after' ? ' seg-on' : '') }
        ];
    }
    handleSelect(e) {
        const id = e.currentTarget.dataset.id;
        this.sel = this.sel === id ? null : id;
    }

    liveKey(p, r) {
        if (p.id !== 'maya' || !this.liveOk) { return r.key; }
        const s = (this.live.sources || []).find((x) => x.division === r.div);
        return s ? (s.sourceKey || s.division + ' contact') : r.key;
    }

    get unify() {
        const after = this.after;
        // left: records grouped by org, in people order so lines cross as little as possible
        const groups = [];
        const recPos = {};
        let y = 0;
        DIVS.forEach((d) => {
            const rows = [];
            const top = y;
            y += GROUP_H;
            PEOPLE.forEach((p) => p.recs.filter((r) => r.div === d.code).forEach((r) => {
                const k = p.id + '-' + d.code;
                recPos[k] = y + REC_H / 2;
                const on = !this.sel || this.sel === p.id;
                rows.push({
                    key: k, pid: p.id, name: p.name, recKey: this.liveKey(p, r), via: r.via, piper: r.piper,
                    live: p.live && this.liveOk,
                    cls: 'rec' + (after && !on ? ' rec-dim' : '') + (after && this.sel === p.id ? ' rec-sel' : '')
                });
                y += REC_H;
            }));
            groups.push({ key: d.code, name: d.name, count: rows.length + (rows.length === 1 ? ' record' : ' records'),
                dot: 'dot dot-' + d.code.toLowerCase(), rows, style: 'top:' + top + 'px' });
        });
        const total = y;
        const ph = total / PEOPLE.length;
        const paths = [];
        const people = PEOPLE.map((p, i) => {
            const cy = i * ph + ph / 2;
            const on = !this.sel || this.sel === p.id;
            const divs = [...new Set(p.recs.map((r) => r.div))];
            p.recs.forEach((r) => {
                const ry = recPos[p.id + '-' + r.div];
                const rule = RULE[r.rule];
                paths.push({ key: p.id + r.div, d: 'M0 ' + ry + ' C' + MID_W / 2 + ' ' + ry + ' ' + MID_W / 2 + ' ' + cy + ' ' + MID_W + ' ' + cy,
                    cls: 'ln ln-' + rule.cls + (on ? '' : ' ln-dim') + (this.sel === p.id ? ' ln-sel' : '') });
            });
            const rules = [...new Set(p.recs.map((r) => r.rule))].filter((r) => r !== 'single');
            return {
                key: p.id, id: p.id, name: p.name, initials: p.initials, title: p.title, loc: p.loc, role: p.role,
                isMaya: p.id === 'maya', live: p.live && this.liveOk,
                style: 'height:' + ph + 'px',
                cls: 'pp' + (on ? '' : ' pp-dim') + (this.sel === p.id ? ' pp-sel' : ''),
                count: p.recs.length === 1 ? '1 record' : p.recs.length + ' records → 1 person',
                joined: rules.map((r) => ({ key: r, label: RULE[r].label, cls: 'rule rule-' + RULE[r].cls })),
                dots: divs.map((d) => ({ key: d, cls: 'dot dot-' + d.toLowerCase(), title: DIVS.find((x) => x.code === d).name })),
                note: p.note
            };
        });
        return { groups, people, paths, height: total, style: 'height:' + total + 'px',
            viewBox: '0 0 ' + MID_W + ' ' + total, svgStyle: 'width:' + MID_W + 'px;height:' + total + 'px' };
    }
    get selected() {
        const p = PEOPLE.find((x) => x.id === this.sel);
        if (!p) { return null; }
        return {
            name: p.name,
            text: p.recs.length === 1
                ? 'Known to one division only. Data 360 keeps the record ready for the day another door opens.'
                : p.recs.length + ' records in ' + new Set(p.recs.map((r) => r.div)).size + ' orgs, one person. Joined by '
                    + [...new Set(p.recs.map((r) => r.rule))].filter((x) => x !== 'single').map((x) => RULE[x].label.charAt(0).toLowerCase() + RULE[x].label.slice(1)).join(' and ') + '.',
            note: p.note,
            isMaya: p.id === 'maya'
        };
    }

    // ------------------------------------------------------------ relationship matrix
    get divHeads() { return DIVS.map((d) => ({ key: d.code, name: d.short, dot: 'dot dot-' + d.code.toLowerCase() })); }
    get matrix() {
        return PEOPLE.map((p) => ({
            key: p.id, id: p.id, name: p.name, title: p.title, role: p.role, initials: p.initials, isMaya: p.id === 'maya',
            cls: 'mx-row' + (this.sel === p.id ? ' mx-sel' : ''),
            cells: DIVS.map((d) => {
                const c = p.cells[d.code];
                const r = p.recs.find((x) => x.div === d.code);
                return { key: d.code, text: c ? c[0] : '', has: !!c, piper: !!(r && r.piper),
                    cls: 'mx-c' + (c ? ' mx-' + c[1] : '') };
            })
        }));
    }

    // ------------------------------------------------------------ coverage
    get coverage() {
        return COVERAGE.map((c) => {
            const d = DIVS.find((x) => x.code === c.code);
            return { ...c, key: c.code, name: d.name, dot: 'dot dot-' + c.code.toLowerCase(),
                stCls: 'st st-' + c.state.toLowerCase(), peopleLabel: c.people + (c.people === 1 ? ' person' : ' people') };
        });
    }

    // ------------------------------------------------------------ navigation
    handleOpenMaya() {
        this[NavigationMixin.Navigate]({ type: 'standard__navItemPage', attributes: { apiName: this.buyerTabApiName } });
    }
}
