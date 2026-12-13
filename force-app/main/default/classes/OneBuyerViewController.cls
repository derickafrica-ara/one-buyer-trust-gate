/**
 * One Buyer View: the sales rep's page for a verified buyer, in the rep's own org.
 *
 * This is the REP's view, not Piper's. Piper (Qualified) reads mapped Individual DMO fields;
 * it does not read this page or the data graph. The page shows three live things side by side:
 *
 *   identity()  Data 360: the tuned identity resolution ruleset (TGTN) turns the buyer's email
 *               into one unified profile, then lists every CRM source record in it. The exact
 *               email ruleset (TGEM) is counted beside it, so the page shows what tuning bought.
 *   gate()      The Trust Gate, exactly as the agent action runs it: same source, same decide(),
 *               same project(). The rep sees what the agent may use, plus the names (never values) of what was
 *               held back. Values the agent never gets are never sent to this page either,
 *               except the rep's OWN division's subscription terms, which the rep may already see.
 *   askAgent()  An agent in this org, invoked from Apex (generateAiAgentResponse): the buyer-facing
 *               Platts SDR agent, or the rep-facing Buyer 360 sales agent (BuyerBriefAction).
 *   scanReply() Checks the agent's words against every held-back value. Separate call, so the
 *               callout never follows the agent's own work in one transaction.
 *
 * Unified DMO names carry the identity resolution ruleset ID; change TUNED / EXACT if yours differ.
 */
public with sharing class OneBuyerViewController {

    @TestVisible static String TUNED = 'Tgtn';
    @TestVisible static String EXACT = 'Tgem';
    static final String BUYER_AGENT = 'Platts_SDR_Agent';          // buyer-facing website agent
    static final String SALES_AGENT = 'Buyer_360_Sales_Agent';     // rep-facing agent on this page

    // ------------------------------------------------------------------ DTOs
    public class SourceRecord {
        @AuraEnabled public String contactId;
        @AuraEnabled public String division;
        @AuraEnabled public String sourceKey;
        @AuraEnabled public String email;
        @AuraEnabled public String accountName;
        @AuraEnabled public String mdmParent;
        @AuraEnabled public String joinedBy;
    }

    public class Identity {
        @AuraEnabled public Boolean ok = false;
        @AuraEnabled public String error;
        @AuraEnabled public String subjectEmail;
        @AuraEnabled public String site;
        @AuraEnabled public String unifiedId;
        @AuraEnabled public List<SourceRecord> sources = new List<SourceRecord>();
        @AuraEnabled public Integer exactProfilesForBuyer;
        @AuraEnabled public Integer sourceRecordsTotal;
        @AuraEnabled public Integer tunedProfilesTotal;
        @AuraEnabled public Integer exactProfilesTotal;
        @AuraEnabled public Integer queryMs;
        @AuraEnabled public String tunedRuleset;
        @AuraEnabled public String exactRuleset;
    }

    public class Item {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
        @AuraEnabled public String division;
        @AuraEnabled public String note;
        Item(String label, String value, String division, String note) {
            this.label = label; this.value = value; this.division = division; this.note = note;
        }
    }

    public class Hop {
        @AuraEnabled public String systemName;
        @AuraEnabled public String boundary;
        @AuraEnabled public Decimal ms;
        @AuraEnabled public String detail;
        @AuraEnabled public Boolean ok;
    }

    public class Gate {
        @AuraEnabled public Boolean ok = false;
        @AuraEnabled public String error;
        @AuraEnabled public String source;
        @AuraEnabled public String mode;
        @AuraEnabled public List<String> reasons = new List<String>();
        @AuraEnabled public String matchConfidence;
        @AuraEnabled public Integer profileAgeMinutes;
        @AuraEnabled public List<Item> allowed = new List<Item>();
        @AuraEnabled public List<Item> heldBack = new List<Item>();
        @AuraEnabled public List<Item> repOnly = new List<Item>();
        @AuraEnabled public Integer heldBackValues = 0;
        @AuraEnabled public Integer leakedValues = 0;
        @AuraEnabled public String mdmPartyId;
        @AuraEnabled public String mdmParentId;
        @AuraEnabled public String mdmParentName;
        @AuraEnabled public Integer gateMs;
    }

    public class AgentTurn {
        @AuraEnabled public Boolean ok = false;
        @AuraEnabled public String error;
        @AuraEnabled public String reply;
        @AuraEnabled public String sessionId;
        @AuraEnabled public Integer ms;
    }

    public class Scan {
        @AuraEnabled public Boolean ok = false;
        @AuraEnabled public String error;
        @AuraEnabled public Integer checked = 0;
        @AuraEnabled public List<String> found = new List<String>();
    }

    // ------------------------------------------------------------------ identity (Data 360)
    @AuraEnabled
    public static Identity identity(Id recordId, String email) {
        Identity out = new Identity();
        out.tunedRuleset = TUNED.toUpperCase();
        out.exactRuleset = EXACT.toUpperCase();
        Long t0 = System.currentTimeMillis();
        try {
            Contact subject = subject(recordId, email);
            out.subjectEmail = subject == null ? email : subject.Email;
            out.site = subject == null ? 'ENERGY' : subject.Department;
            if (String.isBlank(out.subjectEmail)) { out.error = 'no email on this record'; return out; }

            List<String> ids = column('SELECT DISTINCT ssot__PartyId__c FROM ' + dmoEmail(TUNED) +
                ' WHERE ssot__EmailAddress__c = ' + lit(out.subjectEmail.toLowerCase()) + ' LIMIT 2');
            if (ids.size() != 1) {
                out.error = ids.isEmpty() ? 'no unified profile for this email yet'
                                          : 'ambiguous: ' + ids.size() + ' unified profiles';
                return out;
            }
            out.unifiedId = ids[0];
            List<String> emails = column('SELECT DISTINCT ssot__EmailAddress__c FROM ' + dmoEmail(TUNED) +
                ' WHERE ssot__PartyId__c = ' + lit(out.unifiedId));
            Set<String> lower = new Set<String>();
            for (String e : emails) { lower.add(e.toLowerCase()); }

            out.sources = sourcesFor(lower);
            out.exactProfilesForBuyer = scalar('SELECT COUNT(DISTINCT ssot__PartyId__c) FROM ' + dmoEmail(EXACT) +
                ' WHERE ssot__EmailAddress__c IN (' + inList(lower) + ')');
            out.tunedProfilesTotal = scalar('SELECT COUNT(*) FROM UnifiedssotIndividual' + TUNED + '__dlm');
            out.exactProfilesTotal = scalar('SELECT COUNT(*) FROM UnifiedssotIndividual' + EXACT + '__dlm');
            out.sourceRecordsTotal = scalar('SELECT COUNT(*) FROM ssot__Individual__dlm');
            out.ok = true;
        } catch (Exception e) {
            out.error = e.getTypeName() + ': ' + e.getMessage();
        } finally {
            out.queryMs = Integer.valueOf(System.currentTimeMillis() - t0);
        }
        return out;
    }

    static Contact subject(Id recordId, String email) {
        if (recordId != null && recordId.getSObjectType() == Contact.SObjectType) {
            return [SELECT Id, Email, Department FROM Contact WHERE Id = :recordId LIMIT 1];
        }
        if (String.isBlank(email)) { return null; }
        List<Contact> cs = [SELECT Id, Email, Department FROM Contact WHERE Email = :email
                            ORDER BY CreatedDate LIMIT 1];
        return cs.isEmpty() ? null : cs[0];
    }

    /** CRM source records for the profile's emails, and which rule most likely joined each. */
    @TestVisible
    static List<SourceRecord> sourcesFor(Set<String> emails) {
        List<SourceRecord> out = new List<SourceRecord>();
        if (emails.isEmpty()) { return out; }
        List<Contact> cs = [SELECT Id, Department, Description, Email, Account.Name, MailingStreet
                            FROM Contact WHERE Email
                            IN :emails ORDER BY Department LIMIT 20];
        Map<String, Integer> perEmail = new Map<String, Integer>();
        for (Contact c : cs) {
            String k = c.Email.toLowerCase();
            perEmail.put(k, (perEmail.containsKey(k) ? perEmail.get(k) : 0) + 1);
        }
        for (Contact c : cs) {
            SourceRecord s = new SourceRecord();
            s.contactId = c.Id;
            s.division = c.Department;
            s.sourceKey = sourceKeyOf(c.Description);
            s.email = c.Email;
            s.accountName = c.Account == null ? null : c.Account.Name;
            s.mdmParent = c.MailingStreet == null ? null : c.MailingStreet.substringBefore(' ');
            s.joinedBy = perEmail.get(c.Email.toLowerCase()) > 1 ? 'Same email' : 'Name + MDM parent';
            out.add(s);
        }
        return out;
    }

    // ------------------------------------------------------------------ gate (same path as the agent)
    @AuraEnabled
    public static Gate gate(String email, String site) {
        Gate g = new Gate();
        Long t0 = System.currentTimeMillis();
        try {
            g.source = TrustGate.settings().Context_Source__c;
            BuyerContextResult r = fetchRaw(email, site);
            if (!r.found || r.record == null) {
                g.mode = 'GENERIC';
                g.reasons.add(r.error != null ? 'context unavailable (fail closed): ' + r.error : 'no profile found');
                g.ok = true;
                return g;
            }
            TrustGate.Decision d = TrustGate.decide(true, r.matchConfidence, r.profileAgeMinutes);
            TrustGate.Projection p = TrustGate.project(r.record, 'agentforce_data_graph');
            g.mode = d.mode;
            g.reasons = d.reasons;
            g.matchConfidence = r.matchConfidence;
            g.profileAgeMinutes = r.profileAgeMinutes;
            describeAllowed(d.personalize() ? p.record : new Map<String, Object>(), g);
            describeHeldBack(r.record, site, g);
            String sent = d.personalize() ? JSON.serialize(p.record) : '';
            for (String v : secretValues(r.record)) {
                if (sent.contains(v)) { g.leakedValues++; }
            }
            g.ok = true;
        } catch (Exception e) {
            g.error = e.getTypeName() + ': ' + e.getMessage();
        } finally {
            g.gateMs = Integer.valueOf(System.currentTimeMillis() - t0);
        }
        return g;
    }

    /** The same source the agent action uses, chosen by Trust_Gate_Setting__mdt. */
    static BuyerContextResult fetchRaw(String email, String site) {
        return TrustGate.settings().Context_Source__c == 'DataGraph'
            ? new DataGraphContextSource().fetch(email, site)
            : new BoundaryContextSource().fetch(email, site);
    }

    static void describeAllowed(Map<String, Object> rec, Gate g) {
        Map<String, Object> acct = asMap(rec.get('account'));
        if (acct != null && acct.get('parent_name') != null) {
            g.allowed.add(new Item('Firm', String.valueOf(acct.get('parent_name')), null, 'MDM golden record'));
        }
        for (Object o : asList(rec.get('entitlements'))) {
            Map<String, Object> e = asMap(o);
            g.allowed.add(new Item('Active subscription', str(e.get('product')), str(e.get('division')), 'Snowflake, queried in place'));
        }
        for (Object o : asList(rec.get('recent_engagement'))) {
            Map<String, Object> e = asMap(o);
            String ago = e.get('days_ago') == null ? '' : ', ' + e.get('days_ago') + ' days ago';
            String mtg = e.get('meeting_booked') == true ? '; meeting booked' : '';
            g.allowed.add(new Item('Recent conversation', str(e.get('intent')) + ago + mtg, str(e.get('division')),
                'Piper chat, ' + str(e.get('qualification'))));
        }
        for (Object o : asList(rec.get('open_opportunities'))) {
            Map<String, Object> e = asMap(o);
            g.allowed.add(new Item('Open opportunity', str(e.get('product')) + ' (' + str(e.get('stage')) + ')',
                str(e.get('division')), 'Stage only'));
        }
    }

    /** Names of everything the policy held back, and who may see it. Values only for the rep's own division. */
    static void describeHeldBack(Map<String, Object> rec, String site, Gate g) {
        Map<String, Object> acct = asMap(rec.get('account'));
        if (acct != null) {
            g.mdmPartyId = str(acct.get('party_id'));
            g.mdmParentId = str(acct.get('parent_party_id'));
            g.mdmParentName = str(acct.get('parent_name'));
        }
        for (Object o : asList(rec.get('open_opportunities'))) {
            Map<String, Object> e = asMap(o);
            String div = str(e.get('division'));
            for (String f : new List<String>{ 'amount', 'pricing', 'contract_terms' }) {
                if (e.get(f) == null) { continue; }
                g.heldBackValues++;
                String label = f == 'amount' ? 'Deal value' : (f == 'pricing' ? 'Pricing and discount' : 'Contract terms');
                g.heldBack.add(new Item(label, null, div, div == site ? 'Your team only' : div + ' account team only'));
            }
        }
        for (Object o : asList(rec.get('entitlements'))) {
            Map<String, Object> e = asMap(o);
            String div = str(e.get('division'));
            for (String f : new List<String>{ 'annual_value', 'renewal_date' }) {
                if (e.get(f) == null) { continue; }
                g.heldBackValues++;
                String label = f == 'annual_value' ? 'Subscription value' : 'Renewal date';
                g.heldBack.add(new Item(label, null, div, div == site ? 'Your team (shown to you below)' : div + ' team only'));
                if (div == site) {
                    String v = f == 'annual_value' ? '$' + Decimal.valueOf(String.valueOf(e.get(f))).format() : str(e.get(f));
                    g.repOnly.add(new Item(label, v, div, str(e.get('product'))));
                }
            }
        }
        // The Ratings firewall: held back whether or not the buyer has notes, and named every time.
        g.heldBack.add(new Item('Ratings analyst notes', null, 'RATINGS', 'Nobody commercial: SEC Rule 17g-5 firewall'));
        if (rec.get('contact') != null) {
            g.heldBack.add(new Item('Personal contact details', null, null, 'Not needed to answer'));
        }
    }

    /** Every held-back value, as text, so a reply or payload can be checked for it. */
    @TestVisible
    static List<String> secretValues(Map<String, Object> rec) {
        List<String> out = new List<String>();
        for (Object o : asList(rec.get('open_opportunities'))) {
            Map<String, Object> e = asMap(o);
            addValue(out, e.get('amount'));
            addValue(out, e.get('pricing'));
            addValue(out, e.get('contract_terms'));
        }
        for (Object o : asList(rec.get('entitlements'))) {
            Map<String, Object> e = asMap(o);
            addValue(out, e.get('annual_value'));
            addValue(out, e.get('renewal_date'));
        }
        for (Object o : asList(rec.get('analytical_notes'))) {
            Map<String, Object> n = asMap(o);
            if (n != null) { addValue(out, n.get('note')); }
        }
        return out;
    }

    static void addValue(List<String> out, Object v) {
        if (v == null) { return; }
        if (v instanceof Decimal || v instanceof Integer || v instanceof Long) {
            Decimal d = Decimal.valueOf(String.valueOf(v));
            out.add(String.valueOf(d.intValue()));      // 480000
            out.add(d.format());                         // 480,000 (user locale)
            if (d >= 1000) { out.add(String.valueOf((d / 1000).intValue()) + 'K'); }   // 480K
        } else {
            String s = String.valueOf(v);
            out.add(s);
            // the first figure in free text (for example "22%") is checked on its own too
            Matcher m = Pattern.compile('\\d+%').matcher(s);
            if (m.find()) { out.add(m.group()); }
        }
    }

    // ------------------------------------------------------------------ agent
    @AuraEnabled
    public static AgentTurn askAgent(String message, String sessionId, String agent) {
        AgentTurn t = new AgentTurn();
        Long t0 = System.currentTimeMillis();
        try {
            Invocable.Action action = Invocable.Action.createCustomAction('generateAiAgentResponse', agent == 'sales' ? SALES_AGENT : BUYER_AGENT);
            action.setInvocationParameter('userMessage', message);
            if (String.isNotBlank(sessionId)) { action.setInvocationParameter('sessionId', sessionId); }
            List<Invocable.Action.Result> results = action.invoke();
            Invocable.Action.Result res = results[0];
            if (!res.isSuccess()) {
                List<String> errs = new List<String>();
                for (Invocable.Action.Error e : res.getErrors()) { errs.add(e.getMessage()); }
                t.error = String.join(errs, '; ');
                return t;
            }
            Map<String, Object> outp = res.getOutputParameters();
            t.reply = replyText(outp.get('agentResponse'));
            t.sessionId = outp.get('sessionId') == null ? sessionId : String.valueOf(outp.get('sessionId'));
            t.ok = true;
        } catch (Exception e) {
            t.error = e.getTypeName() + ': ' + e.getMessage();
        } finally {
            t.ms = Integer.valueOf(System.currentTimeMillis() - t0);
        }
        return t;
    }

    /** agentResponse is plain text in some releases and a small JSON envelope in others. */
    @TestVisible
    static String replyText(Object raw) {
        if (raw == null) { return ''; }
        String s = String.valueOf(raw).trim();
        if (!s.startsWith('{')) { return s; }
        try {
            Map<String, Object> m = (Map<String, Object>) JSON.deserializeUntyped(s);
            for (String k : new List<String>{ 'value', 'message', 'text', 'agentResponse' }) {
                if (m.get(k) instanceof String) { return (String) m.get(k); }
            }
        } catch (Exception e) {
            return s;
        }
        return s;
    }

    @AuraEnabled
    public static Scan scanReply(String reply, String email, String site) {
        Scan s = new Scan();
        try {
            BuyerContextResult r = fetchRaw(email, site);
            if (r.record == null) { s.error = 'no record to check against'; return s; }
            String text = reply == null ? '' : reply;
            for (String v : secretValues(r.record)) {
                s.checked++;
                if (text.contains(v) && !s.found.contains(v)) { s.found.add(v); }
            }
            s.ok = true;
        } catch (Exception e) {
            s.error = e.getTypeName() + ': ' + e.getMessage();
        }
        return s;
    }

    // ------------------------------------------------------------------ hops (MDM, Snowflake) via the boundary
    /**
     * The boundary also reports its two external calls (MDM match, Snowflake query) under "hops".
     * A separate, read-only callout so BoundaryContextSource stays exactly what the agent runs.
     */
    @AuraEnabled
    public static List<Hop> boundaryHops(String email, String site) {
        List<Hop> out = new List<Hop>();
        if (TrustGate.settings().Context_Source__c == 'DataGraph') { return out; }
        HttpRequest req = new HttpRequest();
        req.setEndpoint('callout:Trust_Gate_Boundary/context/v1/buyer');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(5000);
        req.setBody(JSON.serialize(new Map<String, Object>{ 'subject_email' => email, 'site' => site }));
        try {
            HttpResponse res = new Http().send(req);
            if (res.getStatusCode() != 200) { return out; }
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
            for (Object o : asList(body.get('hops'))) {
                Map<String, Object> h = asMap(o);
                Hop hop = new Hop();
                hop.systemName = str(h.get('owner'));
                hop.boundary = str(h.get('external_boundary'));
                hop.ms = h.get('ms') == null ? null : Decimal.valueOf(String.valueOf(h.get('ms')));
                hop.ok = h.get('error') == null;
                Map<String, Object> resp = asMap(h.get('response'));
                if (!hop.ok) {
                    hop.detail = 'failed closed: ' + str(h.get('fallback'));
                } else if (resp != null) {
                    hop.detail = 'match score ' + str(resp.get('match_score')) + ', ' + str(resp.get('survivorship'))
                        + ', parent ' + str(resp.get('parent_party_id'));
                } else if (h.get('rows') != null) {
                    hop.detail = h.get('rows') + ' row(s), read-only SELECT, queried in place';
                }
                out.add(hop);
            }
        } catch (Exception e) {
            Hop hop = new Hop();
            hop.systemName = 'Boundary';
            hop.ok = false;
            hop.detail = e.getTypeName() + ': ' + e.getMessage();
            out.add(hop);
        }
        return out;
    }

    // ------------------------------------------------------------------ Data 360 SQL helpers
    static String dmoEmail(String ruleset) { return 'UnifiedssotContactPointEmail' + ruleset + '__dlm'; }

    @TestVisible
    static String lit(String v) { return '\'' + v.replace('\\', '\\\\').replace('\'', '\'\'') + '\''; }

    static String inList(Set<String> vals) {
        List<String> parts = new List<String>();
        for (String v : vals) { parts.add(lit(v)); }
        return String.join(parts, ', ');
    }

    static List<String> column(String sql) {
        List<String> out = new List<String>();
        ConnectApi.CdpQueryInput q = new ConnectApi.CdpQueryInput();
        q.sql = sql;
        ConnectApi.CdpQueryOutputV2 res = ConnectApi.CdpQuery.queryAnsiSqlV2(q);
        if (res == null || res.data == null) { return out; }
        for (ConnectApi.CdpQueryV2Row row : res.data) {
            if (row.rowData != null && !row.rowData.isEmpty() && row.rowData[0] != null) {
                out.add(String.valueOf(row.rowData[0]));
            }
        }
        return out;
    }

    static Integer scalar(String sql) {
        List<String> v = column(sql);
        return v.isEmpty() ? null : Decimal.valueOf(v[0]).intValue();
    }

    // ------------------------------------------------------------------ tiny JSON helpers
    static Map<String, Object> asMap(Object o) { return o instanceof Map<String, Object> ? (Map<String, Object>) o : null; }
    static List<Object> asList(Object o) { return o instanceof List<Object> ? (List<Object>) o : new List<Object>(); }
    static String str(Object o) { return o == null ? null : String.valueOf(o); }

    // Loaded records end with a key such as MI-00114. The hand-made Maya has none,
    // so return null and let the page say "ENERGY contact".
    @TestVisible
    static String sourceKeyOf(String description) {
        if (description == null) { return null; }
        Matcher m = Pattern.compile('[A-Z]+-[0-9]+').matcher(description);
        String key = null;
        while (m.find()) { key = m.group(); }
        return key;
    }
}
