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
    { key: 'a1', division: 'MI', when: 'This Thursday', what: 'RatingsDirect discovery call with the MI account executive', tag: 'Synthetic' },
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

// Cross-org journeys (Synthetic except where live: true, which the page confirms from the Trust Gate).
// x = days ago (negative = booked ahead). Lanes are the division orgs.
export const JOURNEY_LANES = [
    { code: 'RATINGS', name: 'Ratings org' },
    { code: 'MI', name: 'MI org' },
    { code: 'ENERGY', name: 'Energy org' },
    { code: 'INDICES', name: 'Indices org' }
];

export const JOURNEYS = [
    { person: 'maya', name: 'Maya Chen', group: false, touches: [
        { key: 'm1', lane: 'ENERGY', days: 35, title: 'Platts Oil subscriber', sub: 'firm since 2016', live: true, needs: 'Active subscription' },
        { key: 'm2', lane: 'INDICES', days: 14, title: 'Read S&P GSCI factsheet', sub: 'signed in' },
        { key: 'm3', lane: 'ENERGY', days: 9, title: 'Platts webinar', sub: 'Crude outlook 2027' },
        { key: 'm4', lane: 'RATINGS', days: 2, title: 'Piper chat', sub: 'RatingsDirect, qualified', live: true, needs: 'Recent conversation' },
        { key: 'm5', lane: 'MI', days: 2, shift: 70, title: 'Opportunity opened', sub: 'RatingsDirect, Discovery', live: true, needs: 'Open opportunity' },
        { key: 'm6', lane: 'ENERGY', days: 0, title: 'Signed-in chat today', sub: 'agent greets her warmly', live: true, needs: 'PERSONALIZED' },
        { key: 'm7', lane: 'MI', days: -3, title: 'AE call Thursday', sub: '+ Energy specialist', ahead: true }
    ] },
    { person: 'tom', name: 'Tom Hargreaves', group: true, touches: [
        { key: 't1', lane: 'MI', days: 30, title: 'Capital IQ Pro renewal chat', sub: 'Tom, Head of Treasury' },
        { key: 't2', lane: 'MI', days: 6, title: 'Renewal proposal sent', sub: 'Tom' }
    ] },
    { person: 'aisha', name: 'Aisha Bello', group: true, touches: [
        { key: 'a1', lane: 'ENERGY', days: 21, title: 'Platts API trial', sub: 'Aisha, PM energy credit' },
        { key: 'a2', lane: 'INDICES', days: 5, title: 'Benchmark licensing question', sub: 'Aisha' }
    ] }
];

// The joins: what let Salesforce connect one touch to the next across orgs.
export const JOURNEY_LINKS = [
    { key: 'l1', from: 'm4', to: 'm5', label: 'Routed to MI: it sells RatingsDirect' },
    { key: 'l2', from: 'm5', to: 'm6', label: 'Same person: name + MDM parent' }
];
