@isTest
private class BuyerContextActionTest {

    class BoundaryMock implements HttpCalloutMock {
        String confidence;
        Integer status;
        BoundaryMock(String confidence, Integer status) { this.confidence = confidence; this.status = status; }
        public HttpResponse respond(HttpRequest req) {
            System.assert(req.getEndpoint().startsWith('callout:Trust_Gate_Boundary/'), req.getEndpoint());
            System.assert(req.getHeader('Authorization') == null, 'secrets belong in the External Credential, not Apex');
            HttpResponse res = new HttpResponse();
            res.setStatusCode(status);
            res.setBody('{"found":true,"match_confidence":"' + confidence + '","profile_age_minutes":45,"record":' +
                '{"unified_individual_id":"UI-ENERGY-00113","account":{"party_id":"MDM-1027","parent_name":"Northbridge Financial Group"},' +
                '"recent_engagement":[{"division":"RATINGS","intent":"Ratings research access","qualification":"SQL","meeting_booked":true,"days_ago":2}],' +
                '"entitlements":[{"division":"ENERGY","product":"Platts Oil Price Assessments","status":"ACTIVE","annual_value":310000}],' +
                '"open_opportunities":[{"division":"MI","product":"RatingsDirect","stage":"Discovery","amount":480000,"pricing":"22% discount"}]}}');
            return res;
        }
    }

    static BuyerContextAction.Request req(Boolean verified) {
        BuyerContextAction.Request r = new BuyerContextAction.Request();
        r.verifiedEmail = 'maya.chen57@gmail.example';
        r.verifiedSession = verified;
        r.site = 'ENERGY';
        return r;
    }

    static void setup() {
        TrustGate.fieldsOverride = TrustPolicyTestData.fields();
        TrustGate.settingsOverride = TrustPolicyTestData.settings('Boundary');
    }

    @isTest static void verifiedHighConfidenceIsPersonalizedAndSafe() {
        setup();
        Test.setMock(HttpCalloutMock.class, new BoundaryMock('HIGH', 200));
        Test.startTest();
        BuyerContextAction.Response r = BuyerContextAction.getBuyerContext(
            new List<BuyerContextAction.Request>{ req(true) })[0];
        Test.stopTest();
        System.assertEquals('PERSONALIZED', r.mode, r.reasons);
        System.assert(r.buyerContext.contains('Platts Oil Price Assessments'));
        System.assert(!r.buyerContext.contains('480000') && !r.buyerContext.contains('310000')
                      && !r.buyerContext.contains('discount'), r.buyerContext);
    }

    @isTest static void lowConfidenceFallsBackToGeneric() {
        setup();
        Test.setMock(HttpCalloutMock.class, new BoundaryMock('LOW', 200));
        Test.startTest();
        BuyerContextAction.Response r = BuyerContextAction.getBuyerContext(
            new List<BuyerContextAction.Request>{ req(true) })[0];
        Test.stopTest();
        System.assertEquals('GENERIC', r.mode);
        System.assertEquals('', r.buyerContext);
    }

    @isTest static void anonymousNeverCallsOut() {
        setup();
        BuyerContextAction.Response r = BuyerContextAction.getBuyerContext(
            new List<BuyerContextAction.Request>{ req(false) })[0];
        System.assertEquals('GENERIC', r.mode);
        System.assertEquals(0, Limits.getCallouts());
    }

    @isTest static void boundaryOutageFailsClosed() {
        setup();
        Test.setMock(HttpCalloutMock.class, new BoundaryMock('HIGH', 503));
        Test.startTest();
        BuyerContextAction.Response r = BuyerContextAction.getBuyerContext(
            new List<BuyerContextAction.Request>{ req(true) })[0];
        Test.stopTest();
        System.assertEquals('GENERIC', r.mode);
        System.assert(r.reasons.contains('fail closed'), r.reasons);
    }

    @isTest static void dataGraphEnvelopeParses() {
        String serialized = '{"data":[{"json_blob__c":"{\\"unified_individual_id\\":\\"UI-1\\",' +
            '\\"identity_match_confidence__c\\":\\"HIGH\\"}"}]}';
        BuyerContextResult r = DataGraphContextSource.parse(serialized);
        System.assert(r.found);
        System.assertEquals('HIGH', r.matchConfidence);
    }

    @isTest static void dataGraphBlobExtractedFromRowString() {
        // String form of CdpQueryOutput.data as seen in the org (row maps cannot be serialized)
        String raw = '({json_blob__c={"ssot__Id__c":"UI-1","ssot__FirstName__c":"Maya",' +
            '"note":"has } and { inside","UnifiedssotContactPointEmailTgem__dlm":' +
            '[{"ssot__EmailAddress__c":"maya.chen57@gmail.example"}]}, version__c=0})';
        String js = DataGraphContextSource.extractBlob(raw);
        Map<String, Object> rec = (Map<String, Object>) JSON.deserializeUntyped(js);
        System.assertEquals('UI-1', rec.get('ssot__Id__c'));
        System.assertEquals(null, DataGraphContextSource.extractBlob('()'));
    }

    @isTest static void dataGraphSourceFailsClosedWithoutData360() {
        TrustGate.settingsOverride = TrustPolicyTestData.settings('DataGraph');
        DataGraphContextSource src = new DataGraphContextSource();
        System.assert(!src.fetch('', 'ENERGY').found);
        // No Data 360 in a test context: the query throws or returns nothing; either way, not found.
        System.assert(!src.fetch('maya.chen57@gmail.example', 'ENERGY').found);
    }

    @isTest static void dataGraphNeedsExactlyOneUnifiedProfile() {
        System.assertEquals(null, DataGraphContextSource.pickUnifiedId(new List<String>()));
        System.assertEquals(null, DataGraphContextSource.pickUnifiedId(new List<String>{ 'UI-1', 'UI-2' }));
        System.assertEquals('UI-1', DataGraphContextSource.pickUnifiedId(new List<String>{ 'UI-1' }));
        System.assertEquals('o\'\'brien@x.example', DataGraphContextSource.sqlLiteral('o\'brien@x.example'));
    }
}
