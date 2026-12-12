/**
 * Target-architecture source: read the Buyer_Context_Enterprise data graph from Data 360.
 *
 * Two hops, both fail closed:
 *   1. Data 360 SQL: visitor email -> unified individual ID, from the unified contact point
 *      email DMO that identity resolution produced. Zero IDs = not found; more than one =
 *      ambiguous, also not found.
 *   2. getDataGraphDataWithLookupKeys by the graph's primary key (the unified individual ID).
 *
 * Why not look the graph up by email directly: that needs Email Address marked as a
 * secondary lookup on the graph, which Salesforce says cannot be deleted and affects billing.
 * The demo org does without it.
 *
 * The identity signals come from calculated fields on the graph root, when the graph has them:
 *   identity_match_confidence__c  - set LOW by the ambiguity-guard Calculated Insight
 *   profile_refreshed_at__c       - last identity resolution run that touched this profile
 *
 * Unified DMO names carry the identity resolution ruleset ID (TGEM in the demo org); change
 * UNIFIED_* below if your ruleset ID differs.
 *
 * CdpQueryOutput.data holds rows Apex cannot serialize or index (JSON.serialize throws), so
 * the row is read from its string form and the json_blob__c JSON is cut out of it.
 */
public with sharing class DataGraphContextSource implements BuyerContextSource {

    static final String UNIFIED_INDIVIDUAL = 'UnifiedssotIndividualTgem__dlm';
    static final String UNIFIED_EMAIL = 'UnifiedssotContactPointEmailTgem__dlm';

    public BuyerContextResult fetch(String subjectEmail, String site) {
        BuyerContextResult r = new BuyerContextResult();
        Trust_Gate_Setting__mdt s = TrustGate.settings();
        try {
            List<String> ids = unifiedIdsFor(subjectEmail);
            String unifiedId = pickUnifiedId(ids);
            if (unifiedId == null) {
                if (ids.size() > 1) { r.error = 'ambiguous identity: ' + ids.size() + ' unified profiles'; }
                return r;   // fail closed: no single profile => generic
            }
            String lookup = '[' + UNIFIED_INDIVIDUAL + '.ssot__Id__c=' + unifiedId + ']';
            ConnectApi.CdpQueryOutput out = ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys(
                s.Data_Graph_Name__c, lookup);
            String blobJson = (out == null || out.data == null) ? null : extractBlob('' + out.data);
            if (blobJson == null) { return r; }
            return fromRecord((Map<String, Object>) JSON.deserializeUntyped(blobJson));
        } catch (Exception e) {
            r.error = e.getTypeName() + ': ' + e.getMessage();
            return r;   // fail closed: no record => generic
        }
    }

    static List<String> unifiedIdsFor(String email) {
        List<String> ids = new List<String>();
        if (String.isBlank(email)) { return ids; }
        ConnectApi.CdpQueryInput q = new ConnectApi.CdpQueryInput();
        q.sql = 'SELECT DISTINCT ssot__PartyId__c FROM ' + UNIFIED_EMAIL +
            ' WHERE ssot__EmailAddress__c = \'' + sqlLiteral(email) + '\' LIMIT 2';
        ConnectApi.CdpQueryOutputV2 res = ConnectApi.CdpQuery.queryAnsiSqlV2(q);
        if (res == null || res.data == null) { return ids; }
        for (ConnectApi.CdpQueryV2Row row : res.data) {
            if (row.rowData != null && !row.rowData.isEmpty() && row.rowData[0] != null) {
                ids.add(String.valueOf(row.rowData[0]));
            }
        }
        return ids;
    }

    @TestVisible
    static String sqlLiteral(String v) {
        return v.replace('\\', '\\\\').replace('\'', '\'\'');
    }

    /** Exactly one unified profile, or null (none, or ambiguous). */
    @TestVisible
    static String pickUnifiedId(List<String> ids) {
        return (ids != null && ids.size() == 1) ? ids[0] : null;
    }

    /** Cut the first json_blob__c JSON object out of the string form of CdpQueryOutput.data. */
    @TestVisible
    static String extractBlob(String raw) {
        if (raw == null) { return null; }
        Integer at = raw.indexOf('json_blob__c=');
        if (at < 0) { return null; }
        Integer start = raw.indexOf('{', at);
        if (start < 0) { return null; }
        Integer depth = 0;
        Boolean inString = false;
        Boolean escaped = false;
        for (Integer i = start; i < raw.length(); i++) {
            String c = raw.substring(i, i + 1);
            if (inString) {
                if (escaped) { escaped = false; }
                else if (c == '\\') { escaped = true; }
                else if (c == '"') { inString = false; }
            } else if (c == '"') { inString = true; }
            else if (c == '{') { depth++; }
            else if (c == '}') {
                depth--;
                if (depth == 0) { return raw.substring(start, i + 1); }
            }
        }
        return null;
    }

    @TestVisible
    static BuyerContextResult parse(String serialized) {
        BuyerContextResult r = new BuyerContextResult();
        Map<String, Object> out = (Map<String, Object>) JSON.deserializeUntyped(serialized);
        List<Object> data = (List<Object>) out.get('data');
        if (data == null || data.isEmpty()) { return r; }
        Map<String, Object> row = (Map<String, Object>) data[0];
        Object payload = row.containsKey('json_blob__c') ? row.get('json_blob__c') : row;
        Map<String, Object> rec = payload instanceof String
            ? (Map<String, Object>) JSON.deserializeUntyped((String) payload)
            : (Map<String, Object>) payload;
        return fromRecord(rec);
    }

    static BuyerContextResult fromRecord(Map<String, Object> rec) {
        BuyerContextResult r = new BuyerContextResult();
        r.found = true;
        r.record = rec;
        r.matchConfidence = (String) rec.get('identity_match_confidence__c');
        Object refreshed = rec.get('profile_refreshed_at__c');
        if (refreshed != null) {
            Datetime ts = (Datetime) JSON.deserialize('"' + String.valueOf(refreshed) + '"', Datetime.class);
            r.profileAgeMinutes = Integer.valueOf((Datetime.now().getTime() - ts.getTime()) / 60000);
        }
        return r;
    }
}
