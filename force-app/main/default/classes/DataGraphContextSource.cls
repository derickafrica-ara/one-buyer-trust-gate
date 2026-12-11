/**
 * Target-architecture source: read the Buyer_Context_Enterprise data graph from Data 360.
 *
 * Lookup is by the visitor's email via getDataGraphDataWithLookupKeys, then the identity
 * signals come from calculated fields on the graph root:
 *   identity_match_confidence__c  - set LOW by the ambiguity-guard Calculated Insight
 *   profile_refreshed_at__c       - last identity resolution run that touched this profile
 *
 * VERIFY ON FIRST DEPLOY: the lookup-key syntax and the JSON envelope of CdpQueryOutput
 * depend on how the data graph is defined in your org. The parsing below is defensive and
 * is covered by BuyerContextActionTest with a recorded response shape.
 */
public with sharing class DataGraphContextSource implements BuyerContextSource {

    public BuyerContextResult fetch(String subjectEmail, String site) {
        BuyerContextResult r = new BuyerContextResult();
        Trust_Gate_Setting__mdt s = TrustGate.settings();
        try {
            String lookup = '[ssot__ContactPointEmail__dlm.ssot__EmailAddress__c=' + subjectEmail + ']';
            ConnectApi.CdpQueryOutput out = ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys(
                s.Data_Graph_Name__c, lookup);
            return parse(JSON.serialize(out));
        } catch (Exception e) {
            r.error = e.getTypeName() + ': ' + e.getMessage();
            return r;   // fail closed: no record => generic
        }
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
