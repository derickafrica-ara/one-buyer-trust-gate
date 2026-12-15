// SYNTHETIC account view for Northbridge Financial Group (MDM-1027). Every person, record key, product
// and number here is made up for the scenario. Maya's three records match the live org
// (RATINGS-00112, MI-00114, ENERGY contact) and the page confirms them from Data 360 when it opens.

export const ACCOUNT = {
    name: 'Northbridge Financial Group',
    type: 'Asset manager: fixed income and multi-asset',
    aum: '$84B',
    employees: '2,300',
    hq: 'New York',
    offices: 'London, Singapore, Toronto',
    mdm: 'MDM-1027',
    since: 'S&P customer since 2016 (Platts)',
    tier: 'Strategic account'
};

export const DIVS = [
    { code: 'RATINGS', name: 'Ratings', short: 'Ratings' },
    { code: 'MI', name: 'Market Intelligence', short: 'MI' },
    { code: 'ENERGY', name: 'Energy (Platts)', short: 'Energy' },
    { code: 'INDICES', name: 'Dow Jones Indices', short: 'Indices' }
];

// rule: how the record joined its person. email = same email, name = name + MDM parent, single = only record.
export const PEOPLE = [
    { id: 'maya', name: 'Maya Chen', initials: 'MC', title: 'Head of Credit Research', loc: 'New York', role: 'Champion', live: true,
      recs: [
          { div: 'RATINGS', key: 'RATINGS-00112', email: 'mchen057@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'email' },
          { div: 'MI', key: 'MI-00114', email: 'mchen057@northbridgefg.example', via: 'Opportunity contact', rule: 'email' },
          { div: 'ENERGY', key: 'ENERGY contact', email: 'maya.chen57@gmail.example', via: 'Platts sign-in', rule: 'name' } ],
      cells: { RATINGS: ['Piper chat', 'engaged'], MI: ['RatingsDirect opp', 'opp'], ENERGY: ['Platts user', 'customer'] } },
    { id: 'elena', name: 'Elena Vasquez', initials: 'EV', title: 'Chief Risk Officer', loc: 'New York', role: 'Economic buyer',
      recs: [
          { div: 'RATINGS', key: 'RATINGS-00140', email: 'evasquez@northbridgefg.example', via: 'Research request', rule: 'email' },
          { div: 'MI', key: 'MI-00131', email: 'evasquez@northbridgefg.example', via: 'Executive sponsor', rule: 'email' } ],
      cells: { RATINGS: ['Research reader', 'engaged'], MI: ['Exec sponsor', 'opp'] } },
    { id: 'lucas', name: 'Lucas Meyer', initials: 'LM', title: 'Credit Analyst, Maya’s team', loc: 'New York', role: 'User',
      recs: [ { div: 'RATINGS', key: 'RATINGS-00151', email: 'lmeyer@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'single' } ],
      cells: { RATINGS: ['Piper chat', 'engaged'] } },
    { id: 'sophie', name: 'Sophie Laurent', initials: 'SL', title: 'ESG Research Lead', loc: 'London', role: 'Influencer',
      note: 'Kept apart from a Sophie Laurent at Halden Capital: same name, different MDM parent',
      recs: [
          { div: 'RATINGS', key: 'RATINGS-00163', email: 'slaurent@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'email' },
          { div: 'MI', key: 'MI-00160', email: 'slaurent@northbridgefg.example', via: 'ESG webinar', rule: 'email' } ],
      cells: { RATINGS: ['Piper chat', 'engaged'], MI: ['ESG webinar', 'engaged'] } },
    { id: 'tom', name: 'Tom Hargreaves', initials: 'TH', title: 'Head of Treasury', loc: 'New York', role: 'Capital IQ Pro user',
      recs: [ { div: 'MI', key: 'MI-00122', email: 'thargreaves@northbridgefg.example', via: 'Renewal contact', rule: 'single' } ],
      cells: { MI: ['Capital IQ Pro', 'customer'] } },
    { id: 'priya', name: 'Priya Natarajan', initials: 'PN', title: 'Head of Data Procurement', loc: 'New York', role: 'Procurement',
      recs: [ { div: 'MI', key: 'MI-00140', email: 'pnatarajan@northbridgefg.example', via: 'Contract contact', rule: 'single' } ],
      cells: { MI: ['Contracts', 'customer'] } },
    { id: 'aisha', name: 'Aisha Bello', initials: 'AB', title: 'Portfolio Manager, energy credit', loc: 'New York', role: 'Platts power user',
      recs: [
          { div: 'ENERGY', key: 'ENERGY-00141', email: 'abello@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'name' },
          { div: 'INDICES', key: 'INDICES-00052', email: 'abello.pm@mail.example', via: 'Piper chat', piper: true, rule: 'name' } ],
      cells: { ENERGY: ['API trial', 'customer'], INDICES: ['Licensing question', 'white'] } },
    { id: 'kenji', name: 'Kenji Watanabe', initials: 'KW', title: 'Portfolio Manager, Asia credit', loc: 'Singapore', role: 'Platts user',
      recs: [ { div: 'ENERGY', key: 'ENERGY-00172', email: 'kwatanabe@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'single' } ],
      cells: { ENERGY: ['Platts user', 'customer'] } },
    { id: 'daniel', name: 'Daniel Okafor', initials: 'DO', title: 'Quant Analyst', loc: 'Toronto', role: 'Index data user',
      recs: [ { div: 'INDICES', key: 'INDICES-00057', email: 'dokafor@northbridgefg.example', via: 'Piper chat', piper: true, rule: 'single' } ],
      cells: { INDICES: ['Factsheets + chat', 'white'] } }
];

export const COVERAGE = [
    { code: 'RATINGS', state: 'Engaged', people: 4, line1: '3 Piper chats in the last 90 days', line2: 'RatingsDirect interest routed to MI, which sells it',
      guard: 'Ratings analyst notes never leave the Ratings org (firewall)' },
    { code: 'MI', state: 'Customer', people: 5, line1: 'Capital IQ Pro since 2021, renewal in Q1', line2: 'RatingsDirect opportunity in Discovery' },
    { code: 'ENERGY', state: 'Customer', people: 3, line1: 'Platts Oil Price Assessments since 2016, 18 of 20 seats', line2: 'Platts API trial running (Aisha Bello)' },
    { code: 'INDICES', state: 'Whitespace', people: 2, line1: 'No contract yet', line2: '2 benchmark licensing questions in 30 days' }
];

export const ACTIONS = [
    { key: 'n1', title: 'Thursday: one joint call with Maya', why: 'MI leads RatingsDirect discovery; an Energy specialist joins for Platts benchmarks. Approved in Slack today.', who: 'MI + Energy' },
    { key: 'n2', title: 'Offer index licensing to Aisha and Daniel', why: 'Two people asked Indices Piper about benchmark licensing in 30 days. No contract exists yet.', who: 'Indices' },
    { key: 'n3', title: 'Bring Elena into the Capital IQ Pro renewal early', why: 'She is the economic buyer for RatingsDirect too, so one executive conversation covers both.', who: 'MI' }
];

export const POLICY = {
    allowed: ['Firm name and golden record MDM-1027', 'Products in use, by name', 'Open topics, by name only', 'Who to route the buyer to'],
    held: ['Contract, deal and subscription values', 'Pricing and discounts', 'Ratings analyst notes (SEC Rule 17g-5 firewall)', 'Personal emails and phone numbers']
};
