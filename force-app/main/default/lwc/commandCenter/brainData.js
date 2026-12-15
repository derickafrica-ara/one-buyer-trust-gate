// SYNTHETIC rep day for the Command Center tab. The rep (Jordan Avery), every deal, message, meeting,
// note and number here is made up for the scenario. Northbridge facts match Buyer 360 and Account 360
// (MDM-1027, Maya Chen, Thursday joint call approved in Slack at 10:16 AM, Capital IQ Pro renewal in Q1).
// Nothing on this page calls an API: it is a design concept for the rep's "second brain" on Agentforce 360.

export const REP = {
    name: 'Jordan Avery',
    first: 'Jordan',
    initials: 'JA',
    role: 'Strategic Account Director',
    division: 'Market Intelligence',
    territory: 'New York asset managers',
    manager: 'Dana Whitfield',
    quarter: 'Q4',
    brain: { notes: '1,284', people: '212', streams: '4', fresh: 'updated 6 min ago' }
};

// Quota math (kept consistent everywhere): quota $5.0M, won $3.9M = 78%, $1.1M left, open pipeline $6.4M.
export const KPIS = [
    { key: 'k1', value: '78%', label: 'Quota attained', note: '$3.9M of $5.0M this quarter' },
    { key: 'k2', value: '$6.4M', label: 'Open pipeline', note: '15 deals, 5.8x the $1.1M still to close' },
    { key: 'k3', value: '4', label: 'Deals in commit this month', note: '$1.1M on paper. See your forecast below' },
    { key: 'k4', value: '5', label: 'Meetings today', note: '1 prep block protected for you' },
    { key: 'k5', value: '3', label: 'Promises due today', note: 'Remembered from calls, Slack and email', brain: true }
];

// Sources a memory can come from. The letter is drawn in a small square, no vendor logos.
export const SOURCES = {
    crm: { label: 'CRM', glyph: 'C' },
    slack: { label: 'Slack', glyph: '#' },
    mail: { label: 'Email', glyph: '@' },
    cal: { label: 'Calendar', glyph: 'D' },
    call: { label: 'Call notes', glyph: 'N' },
    piper: { label: 'Piper chat', glyph: 'P' },
    you: { label: 'Your pattern', glyph: 'Y' },
    d360: { label: 'Data 360', glyph: '1' }
};

// The morning brief: three things, each with the reasoning and the memories behind it.
export const BRIEF = [
    {
        key: 'b1',
        title: 'Bring Priya Natarajan into the Northbridge renewal today',
        why: 'Both deals you lost this quarter had procurement join after the proposal. Priya runs data procurement at Northbridge and nobody has contacted her in 41 days.',
        action: 'Draft the intro email',
        drafted: 'Draft ready in your voice: 4 sentences, asks for 20 minutes before the proposal goes out.',
        stream: 'Northbridge expansion',
        trail: [
            { key: 't1', src: 'crm', when: '5 weeks ago', text: 'Closed lost, Meridian Re: "Procurement saw the proposal for the first time at signature."' },
            { key: 't2', src: 'crm', when: '9 weeks ago', text: 'Closed lost, Alder Wealth: "Procurement reopened pricing after legal review."' },
            { key: 't3', src: 'd360', when: 'Today', text: 'Account 360: Priya Natarajan, Head of Data Procurement, one MI record, contract contact.' },
            { key: 't4', src: 'mail', when: '41 days ago', text: 'Last email to Priya: renewal dates confirmed. No reply needed, none since.' }
        ]
    },
    {
        key: 'b2',
        title: 'You promised Tom Hargreaves a seat-usage summary by today',
        why: 'You said it on last week\'s call and it never became a task. Tom is on your calendar at 4:00 PM for the Capital IQ Pro renewal.',
        action: 'Build the summary',
        drafted: 'One page ready: 46 of 50 seats active, top 3 workflows, 2 unused seats to reassign.',
        stream: 'Q1 renewals',
        trail: [
            { key: 't1', src: 'call', when: '7 days ago', text: 'Call with Tom: "I\'ll get you seat usage by next Tuesday so you can take it to Elena."' },
            { key: 't2', src: 'crm', when: 'Today', text: 'No open task mentions seat usage on the renewal opportunity.' },
            { key: 't3', src: 'cal', when: 'Today 4:00 PM', text: 'Capital IQ Pro renewal call, Tom Hargreaves, 30 minutes.' }
        ]
    },
    {
        key: 'b3',
        title: 'Thursday with Maya Chen: open with sample data, not slides',
        why: 'Maya asked Piper about RatingsDirect on three S&P sites, and in both earlier calls she stopped the deck to ask for sample data. You also win more often when a specialist joins the second call, and Energy confirmed theirs this morning.',
        action: 'Open Buyer 360',
        nav: 'Buyer_360',
        stream: 'Northbridge expansion',
        trail: [
            { key: 't1', src: 'piper', when: 'Last 5 weeks', text: 'Buyer 360: one buyer across Ratings, Market Intelligence and Energy (MDM-1027).' },
            { key: 't2', src: 'call', when: '2 weeks ago', text: 'Call note: "Maya skipped ahead twice. Wants to see issuer coverage for her own portfolio."' },
            { key: 't3', src: 'slack', when: 'Today 10:16 AM', text: '#northbridge-deal-room: joint call approved, Energy specialist joins for Platts benchmarks.' },
            { key: 't4', src: 'you', when: 'Last 12 months', text: 'You won 7 of 9 deals where a specialist joined the second call, 3 of 8 where none did.' }
        ]
    }
];

export const CALENDAR = [
    { key: 'c1', start: 9.5, time: '9:30', len: '30 min', title: 'Pipeline review', who: 'Dana Whitfield, your manager', prep: 'Dana will ask about Kestrel. It has sat in Legal for 12 days.' },
    { key: 'c2', start: 11, time: '11:00', len: '45 min', title: 'Halden Capital: win-back call', who: 'Marcus Leung, Head of Research', prep: 'They left in March over onboarding time. Lead with the new 10-day onboarding.' },
    { key: 'c3', start: 13, time: '1:00', len: '60 min', title: 'Prep block', who: 'Protected by your second brain', prep: 'You do your best prep right after lunch, so this hour stays clear.', brain: true },
    { key: 'c4', start: 14, time: '2:00', len: '30 min', title: 'Northbridge: internal prep', who: 'Energy specialist, solution engineer', prep: 'Agree who shows the Platts benchmarks on Thursday.' },
    { key: 'c5', start: 16, time: '4:00', len: '30 min', title: 'Capital IQ Pro renewal', who: 'Tom Hargreaves, Northbridge', prep: 'Bring the seat-usage summary you promised.' }
];
export const UPNEXT = { when: 'Thursday 2:00 PM', title: 'Joint call with Maya Chen', sub: 'MI leads RatingsDirect discovery, Energy joins for Platts benchmarks' };

export const SLACK = [
    { key: 's1', chan: '#northbridge-deal-room', who: 'Renee Park', initials: 'RP', when: '10:16 AM', text: 'Joint call approved for Thursday. Energy specialist is in.', tag: 'Approved', tone: 'good' },
    { key: 's2', chan: '#mi-deal-desk', who: 'Omar Siddiqui', initials: 'OS', when: '9:48 AM', text: 'Kestrel redlines are back from their counsel. Two open clauses. Can you look today?', tag: 'Needs you', tone: 'need' },
    { key: 's3', chan: 'Direct message', who: 'Dana Whitfield', initials: 'DW', when: '9:05 AM', text: 'Can you send me your commit number before 9:30?', tag: 'Needs you', tone: 'need' },
    { key: 's4', chan: '#indices-handoffs', who: 'Leah Brandt', initials: 'LB', when: 'Yesterday', text: 'Thanks for the Northbridge intro. Two benchmark licensing questions, I have both.', tag: 'FYI', tone: 'fyi' }
];

export const MAIL = [
    { key: 'm1', who: 'Tom Hargreaves', org: 'Northbridge', when: '8:12 AM', subject: 'Re: Renewal call today', text: 'Looking forward to it. Will you have the usage numbers?', tag: 'Promise due', tone: 'need' },
    { key: 'm2', who: 'Marcus Leung', org: 'Halden Capital', when: '7:40 AM', subject: 'Agenda for 11:00', text: 'Happy to talk. Our main concern is still how long setup took last time.', tag: 'Read before 11:00', tone: 'fyi' },
    { key: 'm3', who: 'Kestrel counsel', org: 'Kestrel Asset Management', when: 'Yesterday', subject: 'Redlines v3', text: 'Attached. Liability cap and data retention remain open.', tag: 'Waiting on legal', tone: 'fyi' }
];

// Stage totals add up to the $6.4M open pipeline (15 deals).
export const STAGES = [
    { key: 'g1', name: 'Discovery', amount: 2.1, label: '$2.1M', deals: 6 },
    { key: 'g2', name: 'Proposal', amount: 1.8, label: '$1.8M', deals: 4 },
    { key: 'g3', name: 'Negotiation', amount: 1.4, label: '$1.4M', deals: 3 },
    { key: 'g4', name: 'Legal', amount: 1.1, label: '$1.1M', deals: 2 }
];

export const DEALS = [
    { key: 'd1', name: 'Northbridge: RatingsDirect', stage: 'Discovery', amount: '$420K', close: 'Feb', memo: 'Warm: Maya asked Piper on 3 sites before you ever called.', tone: 'good' },
    { key: 'd2', name: 'Northbridge: Capital IQ Pro renewal', stage: 'Negotiation', amount: '$310K', close: 'Jan', memo: 'Elena Vasquez decides this and RatingsDirect. One conversation covers both.', tone: 'good' },
    { key: 'd3', name: 'Kestrel Asset Management', stage: 'Legal', amount: '$380K', close: 'this month', memo: 'Stalled 12 days. Your deals usually clear Legal in 11.', tone: 'risk' },
    { key: 'd4', name: 'Halden Capital: win-back', stage: 'Discovery', amount: '$260K', close: 'Mar', memo: 'Lost in March over onboarding time. That is today\'s opening line.', tone: 'note' },
    { key: 'd5', name: 'Bluewater Pension', stage: 'Proposal', amount: '$240K', close: 'Jan', memo: 'Procurement not yet involved. Same pattern as your two losses.', tone: 'risk' }
];

export const CLOSED = {
    won: { count: 7, amount: '$3.9M' },
    lost: { count: 2, amount: '$0.5M' },
    rate: '78%',
    rows: [
        { key: 'x1', name: 'Corvane Partners', result: 'Won', amount: '$640K', lesson: 'Specialist joined the second call.' },
        { key: 'x2', name: 'Meridian Re', result: 'Lost', amount: '$280K', lesson: 'Procurement joined at signature.' },
        { key: 'x3', name: 'Alder Wealth', result: 'Lost', amount: '$220K', lesson: 'Procurement reopened pricing.' }
    ]
};

export const STREAMS = [
    { key: 'w1', name: 'Northbridge expansion', goal: 'RatingsDirect for Maya\'s credit team, on top of the Capital IQ Pro renewal', loops: 3, touched: 'Today',
      next: 'Thursday joint call with Maya', open: ['Priya (procurement) not yet involved', 'Seat-usage summary owed to Tom', 'Elena to sponsor both deals'] },
    { key: 'w2', name: 'Q1 renewals', goal: '6 accounts, $1.9M, all due by the end of March', loops: 2, touched: 'Yesterday',
      next: 'Kestrel redlines: two clauses open', open: ['Kestrel stalled in Legal', 'Bluewater has no procurement contact'] },
    { key: 'w3', name: 'Halden Capital win-back', goal: 'Return a research customer lost in March', loops: 1, touched: 'Today',
      next: '11:00 call with Marcus Leung', open: ['Show the 10-day onboarding plan'] },
    { key: 'w4', name: 'Indices handoffs', goal: 'Pass benchmark licensing interest to the Indices team', loops: 0, touched: 'Yesterday',
      next: 'Leah Brandt owns both Northbridge questions', open: [] }
];

export const PEOPLE = [
    { key: 'p1', id: 'maya', name: 'Maya Chen', initials: 'MC', title: 'Head of Credit Research, Northbridge', last: 'Piper chat, 2 days ago', nav: 'Buyer_360',
      knows: ['Wants sample data before any deck', 'Reads research on Sunday evenings, replies early Monday', 'Cares about issuer coverage for her own portfolio'] },
    { key: 'p2', id: 'tom', name: 'Tom Hargreaves', initials: 'TH', title: 'Head of Treasury, Northbridge', last: 'Email, 8:12 AM today',
      knows: ['Takes numbers to Elena, so give him one page he can forward', 'Prefers a call to a long email', 'You owe him the seat-usage summary'] },
    { key: 'p3', id: 'elena', name: 'Elena Vasquez', initials: 'EV', title: 'Chief Risk Officer, Northbridge', last: 'Executive briefing, 3 weeks ago',
      knows: ['Economic buyer for the renewal and RatingsDirect', 'Asks about risk controls first, price last', 'Has never met you: Dana knows her from a prior account'] },
    { key: 'p4', id: 'priya', name: 'Priya Natarajan', initials: 'PN', title: 'Head of Data Procurement, Northbridge', last: 'Email, 41 days ago',
      knows: ['Wants pricing structure early, not at signature', 'Runs a vendor review every January', 'Not yet involved in either open deal'] }
];

// "Things I've learned about you": patterns from the rep's own closed deals, calendar and messages.
export const PERSONA = [
    { key: 'h1', kind: 'well', title: 'You win when a specialist joins the second call', body: 'In the last 12 months you won 7 of 9 deals where a specialist joined the second call, and 3 of 8 where none did.', use: 'Energy specialist added to Thursday', chips: ['17 closed deals'] },
    { key: 'h2', kind: 'hand', title: 'You lose when procurement arrives late', body: 'Both losses this quarter, Meridian Re and Alder Wealth, had procurement join after the proposal. Your wins had them in by the second meeting.', use: 'Priya and Bluewater flagged', chips: ['2 lost deals'] },
    { key: 'h3', kind: 'hand', title: 'Your deals slow down in Legal', body: 'Your deals spend 11 days in Legal on average. The team average is 6. Redlines usually wait 3 days for your first read.', use: 'Kestrel flagged on day 12', chips: ['Q1 renewals'] },
    { key: 'h4', kind: 'learned', title: 'You prepare best right after lunch', body: '14 of your last 20 prep notes were written between 1:00 and 2:00 PM, and the calls that followed ran shorter.', use: '1:00 PM kept clear', chips: ['Calendar'] },
    { key: 'h5', kind: 'learned', title: 'You write short emails', body: 'Across 600 sent emails the median is 4 sentences. Customers reply to your short ones about twice as often.', use: 'Drafts are written in your voice', chips: ['Email'] },
    { key: 'h6', kind: 'well', title: 'You hand off cleanly to other divisions', body: 'Both Northbridge index questions reached the Indices team the same day, with context. Leah Brandt picked them up without a call.', use: 'Indices handoffs has no open loops', chips: ['Indices handoffs'] }
];
export const KINDS = { learned: 'Learned', well: 'Doing well', hand: 'Could use a hand' };

// Where the rep's attention went: touches per week for each workstream, 0 (quiet) to 4 (hot), oldest first.
export const HEAT_WEEKS = ['7 wk ago', '6 wk', '5 wk', '4 wk', '3 wk', '2 wk', 'Last wk', 'This wk'];
export const HEAT = [
    { key: 'w1', name: 'Northbridge expansion', cells: [0, 1, 1, 2, 2, 3, 3, 4], note: 'Heating up since Maya first asked Piper' },
    { key: 'w2', name: 'Q1 renewals', cells: [1, 1, 2, 2, 3, 3, 2, 3], note: 'Steady. Kestrel is taking most of it' },
    { key: 'w3', name: 'Halden Capital win-back', cells: [0, 0, 0, 0, 1, 1, 2, 3], note: 'New this month' },
    { key: 'w4', name: 'Indices handoffs', cells: [0, 0, 0, 1, 2, 1, 1, 0], note: 'Handed off, cooling down' },
    { key: 'w5', name: 'Bluewater Pension (deal)', cells: [2, 2, 1, 1, 0, 0, 0, 0], note: 'Gone quiet for 4 weeks while in Proposal', cold: true }
];

// Memory map: the rep in the middle, workstreams around, people and patterns on the outside.
export const MAP_NODES = [
    { id: 'you', label: 'Jordan', kind: 'you', x: 380, y: 170, note: 'Everything here is linked to you: 1,284 notes from your calls, messages, meetings and deals.' },
    { id: 'w1', label: 'Northbridge expansion', kind: 'stream', x: 215, y: 95, note: '3 open loops. Next: Thursday joint call with Maya.' },
    { id: 'w2', label: 'Q1 renewals', kind: 'stream', x: 545, y: 95, note: '6 accounts, $1.9M. Kestrel stalled in Legal.' },
    { id: 'w3', label: 'Halden win-back', kind: 'stream', x: 560, y: 250, note: 'Lost in March over onboarding time. Call at 11:00.' },
    { id: 'w4', label: 'Indices handoffs', kind: 'stream', x: 205, y: 255, note: 'Two benchmark licensing questions passed to Leah Brandt.' },
    { id: 'maya', label: 'Maya Chen', kind: 'person', x: 70, y: 40, note: 'Wants sample data before any deck.' },
    { id: 'priya', label: 'Priya Natarajan', kind: 'person', x: 60, y: 130, note: 'Procurement. Not yet involved in either open deal.' },
    { id: 'elena', label: 'Elena Vasquez', kind: 'person', x: 300, y: 25, note: 'Economic buyer for the renewal and RatingsDirect.' },
    { id: 'tom', label: 'Tom Hargreaves', kind: 'person', x: 470, y: 25, note: 'You owe him the seat-usage summary today.' },
    { id: 'kestrel', label: 'Kestrel', kind: 'person', x: 700, y: 60, note: 'Redlines v3: liability cap and data retention open.' },
    { id: 'marcus', label: 'Marcus Leung', kind: 'person', x: 705, y: 285, note: 'Halden Capital. Still worried about setup time.' },
    { id: 'leah', label: 'Leah Brandt', kind: 'person', x: 60, y: 300, note: 'Indices seller who took the Northbridge handoff.' },
    { id: 'h1', label: 'Specialist on call 2', kind: 'pattern', x: 300, y: 315, note: 'Pattern: 7 of 9 won when a specialist joined the second call.' },
    { id: 'h3', label: 'Procurement late', kind: 'pattern', x: 460, y: 320, note: 'Pattern: both losses this quarter had procurement join late.' },
    { id: 'h2', label: 'Slow in Legal', kind: 'pattern', x: 705, y: 170, note: 'Pattern: your deals take 11 days in Legal, the team takes 6.' }
];
export const MAP_EDGES = [
    ['you', 'w1'], ['you', 'w2'], ['you', 'w3'], ['you', 'w4'],
    ['w1', 'maya'], ['w1', 'priya'], ['w1', 'elena'], ['w1', 'tom'], ['w2', 'tom'], ['w2', 'elena'], ['w2', 'kestrel'],
    ['w3', 'marcus'], ['w4', 'leah'], ['w1', 'w4'],
    ['h1', 'w1'], ['h1', 'you'], ['h3', 'w1'], ['h3', 'w2'], ['h3', 'priya'], ['h2', 'kestrel'], ['h2', 'w2']
];

// Canned answers for the Ask box. The last one shows the Trust Gate applying to the rep's own brain.
export const ASKS = [
    { key: 'q1', q: 'What did I promise Northbridge?', words: ['promise', 'owe', 'commit'],
      a: 'Three things are open. A seat-usage summary for Tom, due today. An introduction to the Energy specialist for Maya, which happens on Thursday. And you told Elena\'s office you would send the risk controls overview after the executive briefing. That one is 3 weeks old.',
      cites: [{ key: 'c1', src: 'call', text: 'Call with Tom, 7 days ago' }, { key: 'c2', src: 'slack', text: '#northbridge-deal-room, today' }, { key: 'c3', src: 'mail', text: 'Email to Elena\'s office, 3 weeks ago' }] },
    { key: 'q2', q: 'Why do I lose deals?', words: ['lose', 'lost', 'why'],
      a: 'This quarter you lost two, and both had procurement join after the proposal. Your wins had procurement involved by the second meeting. Two open deals have the same gap right now: Northbridge (Priya) and Bluewater Pension.',
      cites: [{ key: 'c1', src: 'crm', text: 'Closed lost: Meridian Re, Alder Wealth' }, { key: 'c2', src: 'you', text: 'Pattern across 17 closed deals' }] },
    { key: 'q3', q: 'Prep me for Halden at 11:00', words: ['halden', 'prep', '11'],
      a: 'Halden left in March because setup took 9 weeks. Marcus wrote this morning that setup time is still his main concern. Open with the 10-day onboarding plan, then ask what changed in his research team. Do not lead with price: he never raised it.',
      cites: [{ key: 'c1', src: 'crm', text: 'Closed lost reason, March' }, { key: 'c2', src: 'mail', text: 'Marcus Leung, 7:40 AM' }, { key: 'c3', src: 'call', text: 'Exit call notes, March' }] },
    { key: 'q4', q: 'What does Energy charge Northbridge?', words: ['energy', 'charge', 'price', 'contract', 'platts'], held: true,
      a: 'I can\'t show you that. Contract and pricing values from another division are held back by the Trust Gate, the same rule Piper follows. What I can share: Northbridge has been a Platts customer since 2016 and uses 18 of 20 seats. For pricing, ask the Energy account owner.',
      cites: [{ key: 'c1', src: 'd360', text: 'Trust Gate policy: 4 fields shared, pricing held back' }] }
];
export const ASK_FALLBACK = 'This demo answers the four questions above. In production the same box would search your own notes, messages and deals.';

export const HONEST = [
    { key: 'f1', tag: 'Synthetic', text: 'Jordan, every deal, message, meeting, note and number on this page.' },
    { key: 'f2', tag: 'Fact', text: 'Data 360 indexes unstructured content (search index, vector and hybrid search) and serves it to Agentforce through retrievers.' },
    { key: 'f3', tag: 'Assumption', text: 'Slack, email and calendar feeding a private memory space for each rep, and the pattern insights. To verify in discovery.' },
    { key: 'f4', tag: 'Design', text: 'The brain obeys the same Trust Gate as Piper. A rep\'s notes stay private to the rep: managers see pipeline, not memory.' }
];

// "How it would be built": a proposed architecture for S&P. Each box names the Salesforce or enterprise product
// that would do the job, and "was" names the part of a personal second brain (notes app, local server, AI runs)
// it replaces. Product names are Facts; the wiring for this use is an Assumption to verify in discovery.
// lens: which lenses light the box up. tag: F = product exists (Fact), A = Assumption, B = built in this repo.
export const ARCH_LENSES = [
    { v: 'all', label: 'Everything' },
    { v: 'data', label: 'Data in' },
    { v: 'agents', label: 'Agent runs' },
    { v: 'guard', label: 'Guardrails' },
    { v: 'evals', label: 'Evals' }
];
export const ARCH = [
    { key: 'front', kicker: 'Where the rep works', tone: 'front', boxes: [
        { key: 'a1', title: 'Command Center', sub: 'Lightning app page in Sales Cloud. This tab.', was: 'Viewer pages', tag: 'B', lens: ['data'] },
        { key: 'a2', title: 'Ask, in Salesforce and Slack', sub: 'Agentforce employee agent. Answers cite the record or message they came from.', was: 'Ask panel', tag: 'F', lens: ['agents'] },
        { key: 'a3', title: 'Approve and correct', sub: 'Flow and Tasks: tick a loop, approve a draft, thumbs up or down. Nothing is sent without the rep.', was: 'Write controls', tag: 'F', lens: ['guard'] }
    ], flow: [ { key: 'f1', dir: 'down', kind: 'agents', text: 'questions and approvals' }, { key: 'f2', dir: 'up', kind: 'data', text: 'the page and the answers' } ] },
    { key: 'platform', kicker: 'Platform', tone: 'platform', boxes: [
        { key: 'b1', title: 'Agentforce 360 Platform', sub: 'Atlas Reasoning Engine plans each run. Open model layer: Claude by default, GPT as challenger.', was: 'Local server', tag: 'F', lens: ['agents'], wide: true },
        { key: 'b2', title: 'Einstein Trust Layer + Trust Gate', sub: 'Every prompt and answer passes through. The Trust Gate policy is the same one Piper follows: 4 fields shared, pricing held back.', was: 'Read-only, never-leave-the-vault rules', tag: 'B', lens: ['guard'], wide: true }
    ], flow: [ { key: 'f1', dir: 'down', kind: 'agents', text: 'starts each run' } ] },
    { key: 'runs', kicker: 'Agent runs · Agentforce, Prompt Builder and Flow', tone: 'runs', group: true, boxes: [
        { key: 'c1', title: 'Morning brief', sub: 'Every morning. Reads calendar, Slack and deals.', was: "Today's thought", tag: 'A', lens: ['agents'] },
        { key: 'c2', title: 'Things learned', sub: 'Weekly. Closed deals and calendar. No write tools.', was: 'Ten things', tag: 'A', lens: ['agents'] },
        { key: 'c3', title: 'Open loops', sub: 'After each call or meeting. Proposes tasks.', was: 'Open loops', tag: 'A', lens: ['agents'] },
        { key: 'c4', title: 'Tasks', sub: 'On click. Writes Salesforce Tasks the rep approved.', was: 'Task list sync', tag: 'F', lens: ['agents', 'guard'] },
        { key: 'c5', title: 'Ask', sub: 'When the rep asks. Retriever only, read only.', was: 'Ask', tag: 'F', lens: ['agents', 'guard'] }
    ], flow: [ { key: 'f1', dir: 'up', kind: 'data', text: 'grounding, through retrievers' }, { key: 'f2', dir: 'down', kind: 'write', text: 'approved write-backs' } ] },
    { key: 'memory', kicker: 'Memory', tone: 'store', boxes: [
        { key: 'd1', title: 'Data 360', sub: 'Unified profile and data graph, plus a search index (vector and hybrid) over notes, messages and transcripts.', was: 'Index', tag: 'F', lens: ['data'], wide: true },
        { key: 'd2', title: 'Rep memory', sub: 'A private space per rep in Data 360: learned patterns, open loops, feedback. Managers see pipeline, not memory.', was: 'App data', tag: 'A', lens: ['data', 'guard'] },
        { key: 'd3', title: 'Connectors and MuleSoft', sub: 'Data 360 connectors and MuleSoft APIs load and refresh the sources on a schedule.', was: 'Indexer and scheduled jobs', tag: 'F', lens: ['data'] }
    ], flow: [ { key: 'f1', dir: 'up', kind: 'data', text: 'data in' } ] },
    { key: 'sources', kicker: 'Sources', tone: 'source', boxes: [
        { key: 'e1', title: 'Sales Cloud', sub: 'Deals, tasks, activities, call notes. One org per division.', was: 'Notes vault', tag: 'F', lens: ['data'] },
        { key: 'e2', title: 'Slack', sub: 'Deal rooms and direct messages the rep is in.', was: 'Slack', tag: 'A', lens: ['data'] },
        { key: 'e3', title: 'Email and calendar', sub: 'Gmail or Outlook, through Einstein Activity Capture.', was: 'Calendar gaps', tag: 'F', lens: ['data'] },
        { key: 'e4', title: 'Snowflake + Informatica MDM', sub: 'Entitlements and usage by Zero Copy. Golden company record.', was: 'Reference notes', tag: 'A', lens: ['data'] },
        { key: 'e5', title: 'Agent metadata', sub: 'Topics, actions and prompt templates, in source control.', was: 'Skills and plugins', tag: 'F', lens: ['agents'] }
    ] },
    { key: 'evals', kicker: 'Evals', tone: 'evals', boxes: [
        { key: 'g1', title: 'Agentforce Testing Center', sub: 'Batch tests for every agent run before it ships and after every change.', was: 'Acceptance checks', tag: 'F', lens: ['evals'], wide: true },
        { key: 'g2', title: 'Trust Gate evals in CI', sub: 'The repo already runs 48 adversarial prompts and a payload leak check on every push. The same harness covers the brain.', was: 'Eval harnesses', tag: 'B', lens: ['evals', 'guard'], wide: true }
    ] }
];
export const ARCH_TAGS = { F: 'Fact: product exists', A: 'Assumption to verify', B: 'Built in this repo' };

// Forecast builder (sales-rep view). Amounts in $K. Consistent with the KPIs: quota $5.0M, won $3.9M,
// 4 deals ($1.1M) in commit this month, open pipeline $6.4M = Discovery 2.1 + Proposal 1.8 + Negotiation 1.4 + Legal 1.1.
export const FORECAST = {
    quota: 5000,
    won: 3900,
    stages: [
        { key: 'Discovery', total: 2100 }, { key: 'Proposal', total: 1800 },
        { key: 'Negotiation', total: 1400 }, { key: 'Legal', total: 1100 }
    ],
    commit: [
        { key: 'ashgrove', name: 'Ashgrove Capital: new business', account: 'Ashgrove', stage: 'Negotiation', amount: 540 },
        { key: 'kestrel', name: 'Kestrel: data platform', account: 'Kestrel', stage: 'Legal', amount: 380,
          hint: 'Stalled 12 days in Legal with two clauses open. Your deals clear Legal in 11.', suggest: true },
        { key: 'pemberton', name: 'Pemberton Trust: add-on seats', account: 'Pemberton', stage: 'Proposal', amount: 100 },
        { key: 'rowan', name: 'Rowan & Hale: add-on seats', account: 'Rowan & Hale', stage: 'Proposal', amount: 80 }
    ],
    candidates: [
        { key: 'lindqvist', name: 'Lindqvist Partners: new business', account: 'Lindqvist', stage: 'Negotiation', amount: 550, from: 'best',
          hint: 'Verbal yes on Friday\'s call. It is in your call notes, not yet in the CRM.', suggest: true },
        { key: 'nbrenewal', name: 'Northbridge: Capital IQ Pro renewal', account: 'Northbridge', stage: 'Negotiation', amount: 310, from: 'best',
          hint: 'Renewal date is in Q1. Leave it out of this quarter.' },
        { key: 'bluewater', name: 'Bluewater Pension', account: 'Bluewater', stage: 'Proposal', amount: 240, from: 'pipe',
          hint: 'No procurement contact yet. Same pattern as your two losses.' },
        { key: 'halden', name: 'Halden Capital: win-back', account: 'Halden', stage: 'Discovery', amount: 260, from: 'pipe',
          hint: 'First call is today at 11:00. Too early to call.' }
    ],
    // cumulative closed-won by week of the quarter, $K; week 11 is this week
    weeks: [200, 500, 900, 1300, 1600, 2100, 2500, 2900, 3300, 3600, 3900]
};
