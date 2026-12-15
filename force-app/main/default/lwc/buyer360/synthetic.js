// SYNTHETIC enrichment for the Buyer 360 page. Every value here is made up for the scenario and
// is shown with a "Synthetic" tag. Live values (Data 360, Trust Gate, MDM and Snowflake stand-ins,
// the agent) come from Apex and replace nothing here silently.
// Consistent with the opener (Maya Chen, Head of credit research; Northbridge pays for Platts),
// the evidence traces (Ratings chat Day 1, MI RatingsDirect discovery, Platts Oil subscription)
// and trustgate/synth.py (MDM-1027, RATINGS-00112, MI-00114, ENERGY-00113).

export const PERSON = {
    name: 'Maya Chen',
    title: 'Head of Credit Research',
    firm: 'Northbridge Financial Group',
    location: 'New York',
    since: 'At Northbridge since 2019',
    coverage: '140 issuers across energy, utilities and infrastructure credit',
    team: 'Leads 12 credit analysts',
    channel: 'Web chat first, then email',
    persona: 'Champion',
    interests: ['Oil price benchmarks for credit risk models', 'RatingsDirect research access', 'Sector default studies'],
    score: 87
};

export const FIRM = {
    name: 'Northbridge Financial Group',
    type: 'Asset manager: fixed income and multi-asset',
    aum: '$84B',
    employees: '2,300',
    hq: 'New York',
    offices: 'London, Singapore, Toronto',
    founded: '1998',
    customerSince: 'S&P customer since 2016 (Platts)',
    tier: 'Strategic account'
};

export const COMMITTEE = [
    { initials: 'EV', name: 'Elena Vasquez', title: 'Chief Risk Officer', role: 'Economic buyer', division: 'MI' },
    { initials: 'TH', name: 'Tom Hargreaves', title: 'Head of Treasury', role: 'Capital IQ Pro user', division: 'MI' },
    { initials: 'AB', name: 'Aisha Bello', title: 'Portfolio Manager, energy credit', role: 'Platts power user', division: 'ENERGY' }
];

// Activity the live record does not carry. The live Ratings chat is added from the Trust Gate.
export const EXTRA_ACTIVITY = [
    { key: 'a1', division: 'MI', when: 'Thursday 14:00 · approved in Slack today, 10:16 AM', what: 'Joint call: MI account executive leads RatingsDirect discovery, Energy specialist joins for Platts benchmarks', tag: 'Synthetic' },
    { key: 'a2', division: 'ENERGY', when: '9 days ago', what: 'Attended the Platts webinar "Crude outlook 2027"', tag: 'Synthetic' },
    { key: 'a3', division: 'INDICES', when: '14 days ago', what: 'Read the S&P GSCI Crude Oil factsheet', tag: 'Synthetic' },
    { key: 'a4', division: 'ENERGY', when: '5 weeks ago', what: 'Platts Oil Price Assessments: 18 of 20 seats in use', tag: 'Synthetic' }
];

// Measured on the live org, 2026-12-12 (docs/ORG_DEPLOY_TEST.md). Fact.
export const SCORECARD = {
    exact: { profiles: 679, precision: 1.0, recall: 0.82, falseMerges: 0 },
    tuned: { profiles: 591, precision: 0.973, recall: 1.0, falseMerges: 17 },
    guardFlagged: 9,
    sourceRecords: 1097,
    people: 600
};

export const DIVISIONS = [
    { code: 'RATINGS', name: 'Ratings', org: 'Ratings org' },
    { code: 'MI', name: 'Market Intelligence', org: 'MI org' },
    { code: 'ENERGY', name: 'Energy (Platts)', org: 'Energy org' },
    { code: 'INDICES', name: 'Dow Jones Indices', org: 'Indices org' }
];

export const NEXT_BEST_ACTION = {
    title: 'Bring an Energy specialist to Thursday\'s MI call',
    why: 'She is evaluating RatingsDirect for a credit portfolio and her firm already relies on Platts oil benchmarks. One joined-up conversation beats two cold ones.',
    whitespace: 'Indices: benchmark licensing is open whitespace'
};

// The discovery story (scenario fiction, Synthetic): S&P sales leaders asked for this page.
export const DISCOVERY = {
    quote: 'Before my rep picks up the phone, show me everything S&P knows about this buyer on one screen. And show me what the AI is not allowed to say.',
    who: 'S&P sales leaders, discovery workshop 2 of 3',
    problem: 'Siloed data, cold leads',
    solves: 'Today each division sees only its own org, so a buyer S&P already serves starts cold. Buyer 360 ends the cold start: one buyer, one view, every division.',
    asks: [
        { key: 'd1', ask: 'One view of the buyer across all four divisions', where: 'Unification and relationship map' },
        { key: 'd2', ask: 'Proof the AI never overshares', where: 'Trust Gate and leak check' },
        { key: 'd3', ask: 'Tell my rep what to do next', where: 'Next best action' }
    ]
};

// Cross-brand journeys (Synthetic except where live: true, which the page confirms from the Trust Gate).
// col = column on the journey grid (JOURNEY_COLS). Lanes are the division orgs, one per brand.
export const JOURNEY_COLS = ['5 weeks ago', '3 weeks ago', '2 weeks ago', '1 week ago', '2 days ago', 'Today', 'Thursday'];

export const JOURNEY_LANES = [
    { code: 'RATINGS', name: 'Ratings', short: 'Ratings' },
    { code: 'MI', name: 'Market Intelligence', short: 'MI' },
    { code: 'ENERGY', name: 'Energy (Platts)', short: 'Energy' },
    { code: 'INDICES', name: 'Dow Jones Indices', short: 'Indices' }
];

export const JOURNEYS = [
    { person: 'maya', name: 'Maya Chen', initials: 'MC', group: false, touches: [
        { key: 'm1', lane: 'ENERGY', col: 0, title: 'Platts Oil subscriber', sub: 'Firm since 2016', live: true, needs: 'Active subscription' },
        { key: 'm2', lane: 'INDICES', col: 2, title: 'Read GSCI factsheet', sub: 'Signed in' },
        { key: 'm3', lane: 'ENERGY', col: 3, title: 'Platts webinar', sub: 'Crude outlook 2027' },
        { key: 'm4', lane: 'RATINGS', col: 4, title: 'Piper chat', sub: 'RatingsDirect, qualified', live: true, needs: 'Recent conversation' },
        { key: 'm5', lane: 'MI', col: 4, title: 'Opportunity opened', sub: 'RatingsDirect, Discovery', live: true, needs: 'Open opportunity' },
        { key: 'm6', lane: 'ENERGY', col: 5, title: 'Signed-in chat', sub: 'Agent greets her warmly', subBefore: 'Agent treats her as new', live: true, needs: 'PERSONALIZED' },
        { key: 'm7', lane: 'MI', col: 6, title: 'Account exec call', sub: 'With an Energy specialist', ahead: true }
    ] },
    { person: 'tom', name: 'Tom Hargreaves', initials: 'TH', group: true, touches: [
        { key: 't1', lane: 'MI', col: 1, title: 'Capital IQ Pro renewal chat', sub: 'Tom, Head of Treasury' },
        { key: 't2', lane: 'MI', col: 3, title: 'Renewal proposal sent', sub: 'Tom' }
    ] },
    { person: 'aisha', name: 'Aisha Bello', initials: 'AB', group: true, touches: [
        { key: 'a1', lane: 'ENERGY', col: 1, title: 'Platts API trial', sub: 'Aisha, PM energy credit' },
        { key: 'a2', lane: 'INDICES', col: 3, title: 'Benchmark licensing question', sub: 'Aisha' }
    ] }
];

// The joins: what let Salesforce connect one touch to the next across orgs.
export const JOURNEY_LINKS = [
    { key: 'l1', from: 'm4', to: 'm5', label: 'Routed to MI: it sells RatingsDirect' },
    { key: 'l2', from: 'm5', to: 'm6', label: 'Same person: name + MDM parent' }
];

// SIMULATED Tableau Next dashboard (the Tableau Next tab). Same numbers as opener slide 8: illustrative
// year-one targets, baselined per site in Phase 0 (Assumption). Tableau Next is not in this org.
const spark = (pts) => {
    const step = 100 / (pts.length - 1);
    const line = pts.map((y, i) => (i ? 'L' : 'M') + (i * step).toFixed(1) + ' ' + y).join(' ');
    return { line, area: line + ' L100 40 L0 40Z' };
};
export const TABLEAU = {
    kpis: [
        { key: 'k1', title: 'Duplicate outreach', sub: 'Year one vs. baseline', value: '−50%',
          change: '▼ 50 pts vs. baseline · lower is better', note: 'Fell in every quarter since go-live.',
          spark: spark([6, 8, 7, 9, 9, 10, 12, 11, 13, 13, 14, 15, 15, 14, 17, 18, 17, 17, 19, 20, 19, 23, 21, 23]) },
        { key: 'k2', title: 'Chats with cross-division context', sub: 'Known enterprise accounts', value: '63%',
          change: '▲ 63 pts vs. 0% at baseline', note: 'Ratings leads at 71%.',
          spark: spark([40, 39, 37, 35, 36, 34, 33, 32, 31, 31, 30, 29, 27, 27, 26, 24, 24, 23, 21, 20, 21, 19, 18, 16]) },
        { key: 'k3', title: 'Repeat qualification questions', sub: 'Per eligible conversation', value: '−40%',
          change: '▼ 40% vs. baseline · lower is better', note: 'Levelled off after Q3.',
          spark: spark([5, 7, 6, 9, 8, 8, 10, 10, 12, 11, 11, 12, 12, 14, 13, 14, 15, 16, 15, 16, 18, 18, 20, 19]) },
        { key: 'k4', title: 'Wrong-buyer disclosures', sub: 'All sites, year one', value: '0',
          change: '✓ target is zero', note: '0 Ratings firewall exceptions.',
          spark: spark([39, 39, 39, 39, 39, 39, 39, 39, 39, 39, 39, 39]) }
    ],
    byDivision: [
        { key: 'd1', name: 'Ratings', pct: 71 },
        { key: 'd2', name: 'Energy', pct: 66 },
        { key: 'd3', name: 'Market Intelligence', pct: 61 },
        { key: 'd4', name: 'Dow Jones Indices', pct: 52 }
    ],
    quarters: [
        { key: 'q0', label: 'Base', value: 100 },
        { key: 'q1', label: 'Q1', value: 86 },
        { key: 'q2', label: 'Q2', value: 68 },
        { key: 'q3', label: 'Q3', value: 57 },
        { key: 'q4', label: 'Q4', value: 50 }
    ],
    outcomes: [
        { key: 'o1', label: 'Personalized (high-confidence match)', pct: 63, color: '#0b5cab' },
        { key: 'o2', label: 'Generic greeting (stale or ambiguous)', pct: 30, color: '#1b96ff' },
        { key: 'o3', label: 'Held for a human (Ratings topics)', pct: 7, color: '#90d0fe' }
    ],
    strip: [
        { key: 's1', title: 'Warm pipeline recovered', value: '$0.6M–3M', sub: 'per year, from cold starts' },
        { key: 's2', title: 'Identity match precision', value: '≥98%', sub: 'go-live gate' },
        { key: 's3', title: 'Time to recognize a buyer', value: '<2 s', sub: 'in live chat' },
        { key: 's4', title: 'Profile freshness across sites', value: '≤3 h', sub: 'go-live gate' },
        { key: 's5', title: 'Joint calls, not cold outreach', value: '1 in 3', sub: 'cross-division signals' }
    ],
    question: 'Which divisions get the most from the shared buyer view?',
    insight: 'Ratings gains most, at 71%. Duplicate outreach is down 50% and wrong-buyer disclosures stay at 0, so about $0.6M to $3M a year of cold pipeline now starts warm.',
    suggestions: ['Show Ratings only', 'Compare to baseline', 'Explain the drop']
};
