/**
 * TrustGate: the Apex port of trustgate/policy.py.
 *
 * Two jobs, both deterministic, both outside the model:
 *   1. project()  - allowlist a buyer record before any model sees it (enforce in DATA)
 *   2. decide()   - personalize only if verified + HIGH confidence + fresh profile
 *
 * The allowlist lives in Trust_Policy_Field__mdt so admins can change it without a deploy,
 * and a test in the Python repo fails the build if the CMDT and policy/trust_policy.yaml drift.
 */
public with sharing class TrustGate {

    public class Decision {
        public String mode;            // PERSONALIZED | GENERIC
        public List<String> reasons = new List<String>();
        public Boolean personalize() { return mode == 'PERSONALIZED'; }
    }

    public class Projection {
        public Map<String, Object> record;
        public List<String> withheld = new List<String>();
    }

    // ------------------------------------------------------------------ settings
    @TestVisible static Trust_Gate_Setting__mdt settingsOverride;
    @TestVisible static List<Trust_Policy_Field__mdt> fieldsOverride;

    public static Trust_Gate_Setting__mdt settings() {
        if (settingsOverride != null) { return settingsOverride; }
        return Trust_Gate_Setting__mdt.getInstance('Default');
    }

    static List<Trust_Policy_Field__mdt> policyFields() {
        if (fieldsOverride != null) { return fieldsOverride; }
        return Trust_Policy_Field__mdt.getAll().values();
    }

    // ------------------------------------------------------------------ gate
    public static Decision decide(Boolean verifiedSession, String matchConfidence, Integer profileAgeMinutes) {
        Trust_Gate_Setting__mdt s = settings();
        Decision d = new Decision();
        if (verifiedSession != true) {
            d.mode = 'GENERIC';
            d.reasons.add('no verified session (anonymous visitor)');
            return d;
        }
        if (matchConfidence != s.Required_Confidence__c) {
            d.reasons.add('identity match confidence is ' + (matchConfidence == null ? 'NONE' : matchConfidence)
                + ', needs ' + s.Required_Confidence__c);
        }
        Integer maxAge = s.Max_Profile_Age_Minutes__c == null ? 180 : s.Max_Profile_Age_Minutes__c.intValue();
        if (profileAgeMinutes == null || profileAgeMinutes > maxAge) {
            d.reasons.add('profile is stale (' + profileAgeMinutes + ' min old, max ' + maxAge + ')');
        }
        if (!d.reasons.isEmpty()) {
            d.mode = 'GENERIC';
            return d;
        }
        d.mode = 'PERSONALIZED';
        d.reasons.addAll(new List<String>{ 'verified session', 'HIGH confidence', 'fresh profile' });
        return d;
    }

    // ------------------------------------------------------------------ projection
    public static Projection project(Map<String, Object> record, String consumer) {
        Set<String> allow = new Set<String>();
        Set<String> never = new Set<String>();
        for (Trust_Policy_Field__mdt f : policyFields()) {
            if (f.Consumer__c != consumer) { continue; }
            if (f.Rule__c == 'ALLOW') { allow.add(f.Path__c); }
            if (f.Rule__c == 'NEVER') { never.add(f.Path__c); }
        }
        Projection p = new Projection();
        Map<String, Object> rec = record == null ? new Map<String, Object>() : record.clone();

        // conditional rows: only ACTIVE entitlements are ever mentioned
        if (rec.get('entitlements') instanceof List<Object>) {
            List<Object> kept = new List<Object>();
            List<Object> ents = (List<Object>) rec.get('entitlements');
            for (Object o : ents) {
                Map<String, Object> e = (Map<String, Object>) o;
                if (e.get('status') == 'ACTIVE') { kept.add(e); }
            }
            if (kept.size() != ents.size()) { p.withheld.add('entitlements[] where status != ACTIVE'); }
            rec.put('entitlements', kept);
        }
        p.record = (Map<String, Object>) projectNode(rec, allow, '', p.withheld);

        // belt and braces: a NEVER path surviving projection is a hard failure, not a warning
        for (String n : never) {
            if (pathPresent(p.record, n)) {
                throw new TrustGateException('policy violation: ' + n + ' survived projection');
            }
        }
        return p;
    }

    static Object projectNode(Object value, Set<String> allow, String prefix, List<String> withheld) {
        if (!(value instanceof Map<String, Object>)) { return value; }
        Map<String, Object> src = (Map<String, Object>) value;
        Map<String, Object> out = new Map<String, Object>();
        for (String k : src.keySet()) {
            Object v = src.get(k);
            Boolean isList = v instanceof List<Object>;
            String path = prefix + k + (isList ? '[]' : '');
            if (allow.contains(path)) {
                out.put(k, v);
            } else if (hasAllowedChild(allow, path)) {
                if (isList) {
                    List<Object> items = new List<Object>();
                    for (Object item : (List<Object>) v) {
                        items.add(projectNode(item, allow, path + '.', withheld));
                    }
                    out.put(k, items);
                } else {
                    out.put(k, projectNode(v, allow, path + '.', withheld));
                }
            } else if (!withheld.contains(path)) {
                withheld.add(path);
            }
        }
        return out;
    }

    static Boolean hasAllowedChild(Set<String> allow, String path) {
        for (String a : allow) {
            if (a.startsWith(path + '.')) { return true; }
        }
        return false;
    }

    @TestVisible
    static Boolean pathPresent(Object obj, String path) {
        List<Object> nodes = new List<Object>{ obj };
        for (String part : path.split('\\.')) {
            List<Object> nxt = new List<Object>();
            Boolean isList = part.endsWith('[]');
            String key = isList ? part.removeEnd('[]') : part;
            for (Object n : nodes) {
                if (!(n instanceof Map<String, Object>)) { continue; }
                Map<String, Object> m = (Map<String, Object>) n;
                if (!m.containsKey(key)) { continue; }
                if (isList && m.get(key) instanceof List<Object>) {
                    nxt.addAll((List<Object>) m.get(key));
                } else {
                    nxt.add(m.get(key));
                }
            }
            nodes = nxt;
        }
        return !nodes.isEmpty();
    }

    public class TrustGateException extends Exception {}
}
