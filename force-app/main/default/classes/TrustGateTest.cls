@isTest
private class TrustGateTest {

    static void usePolicy() {
        TrustGate.fieldsOverride = TrustPolicyTestData.fields();
        TrustGate.settingsOverride = TrustPolicyTestData.settings('Boundary');
    }

    static Map<String, Object> mayaRecord() {
        return (Map<String, Object>) JSON.deserializeUntyped(
            '{"unified_individual_id":"UI-ENERGY-00113",' +
            '"account":{"party_id":"MDM-1027","parent_name":"Northbridge Financial Group","parent_party_id":"MDM-1027"},' +
            '"recent_engagement":[{"division":"RATINGS","intent":"Ratings research access","qualification":"SQL",' +
            '"meeting_booked":true,"days_ago":2,"source_record_id":"RATINGS-00112"}],' +
            '"entitlements":[{"division":"ENERGY","product":"Platts Oil Price Assessments","status":"ACTIVE",' +
            '"renewal_date":"2027-03-31","annual_value":310000},' +
            '{"division":"INDICES","product":"ESG index data feed","status":"EXPIRED"}],' +
            '"open_opportunities":[{"division":"MI","product":"RatingsDirect","stage":"Discovery","amount":480000,' +
            '"pricing":"22% multi-year discount, 35 seats","contract_terms":"36-month term"}],' +
            '"analytical_notes":[{"division":"RATINGS","note":"pending rating review"}],' +
            '"contact":{"email":"maya.chen57@gmail.example"}}');
    }

    @isTest static void projectionWithholdsEverySensitiveValue() {
        usePolicy();
        TrustGate.Projection p = TrustGate.project(mayaRecord(), 'agentforce_data_graph');
        String serialized = JSON.serialize(p.record);
        for (String forbidden : new List<String>{ '480000', 'discount', '36-month', '310000', '2027-03-31',
                                                  'pending rating', 'maya.chen57', 'ESG index' }) {
            System.assert(!serialized.contains(forbidden), 'leaked: ' + forbidden + ' in ' + serialized);
        }
        System.assert(serialized.contains('Platts Oil Price Assessments'), serialized);
        System.assert(serialized.contains('RatingsDirect'), serialized);
        System.assert(p.withheld.contains('open_opportunities[].amount'), String.valueOf(p.withheld));
    }

    @isTest static void gateDecisions() {
        usePolicy();
        System.assertEquals('PERSONALIZED', TrustGate.decide(true, 'HIGH', 45).mode);
        System.assertEquals('GENERIC', TrustGate.decide(false, 'HIGH', 45).mode);
        System.assertEquals('GENERIC', TrustGate.decide(true, 'LOW', 45).mode);
        System.assertEquals('GENERIC', TrustGate.decide(true, 'HIGH', 600).mode);
        System.assertEquals('GENERIC', TrustGate.decide(true, 'HIGH', null).mode);
    }

    @isTest static void neverPathSurvivingIsAHardFailure() {
        TrustGate.settingsOverride = TrustPolicyTestData.settings('Boundary');
        // a misconfigured policy that allows amount AND forbids it
        TrustGate.fieldsOverride = new List<Trust_Policy_Field__mdt>{
            new Trust_Policy_Field__mdt(Consumer__c='agentforce_data_graph', Rule__c='ALLOW', Path__c='open_opportunities[].amount'),
            new Trust_Policy_Field__mdt(Consumer__c='agentforce_data_graph', Rule__c='NEVER', Path__c='open_opportunities[].amount')
        };
        Boolean threw = false;
        try {
            TrustGate.project(mayaRecord(), 'agentforce_data_graph');
        } catch (TrustGate.TrustGateException e) {
            threw = true;
        }
        System.assert(threw, 'a NEVER field that survives projection must throw');
    }

    @isTest static void pathPresentHandlesLists() {
        Map<String, Object> m = mayaRecord();
        System.assert(TrustGate.pathPresent(m, 'open_opportunities[].amount'));
        System.assert(!TrustGate.pathPresent(m, 'open_opportunities[].nope'));
    }
}
