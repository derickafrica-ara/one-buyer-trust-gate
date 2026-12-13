@isTest
private class BuyerBriefActionTest {

    class BoundaryMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(200);
            res.setBody('{"found":true,"match_confidence":"HIGH","profile_age_minutes":45,"record":' +
                '{"unified_individual_id":"UI-ENERGY-00113","account":{"party_id":"MDM-1027","parent_party_id":"MDM-1027","parent_name":"Northbridge Financial Group"},' +
                '"recent_engagement":[{"division":"RATINGS","intent":"Ratings research access","qualification":"SQL","meeting_booked":true,"days_ago":2,"channel":"Piper web chat"}],' +
                '"entitlements":[{"division":"ENERGY","product":"Platts Oil Price Assessments","status":"ACTIVE","annual_value":310000,"renewal_date":"2027-03-31"}],' +
                '"analytical_notes":[{"note":"Outlook under review"}],' +
                '"contact":{"email":"maya.chen57@gmail.example"},' +
                '"open_opportunities":[{"division":"MI","product":"RatingsDirect","stage":"Discovery","amount":480000,"pricing":"22% multi-year discount","contract_terms":"36-month term"}]}}');
            return res;
        }
    }

    class DownMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(503);
            res.setBody('{}');
            return res;
        }
    }

    static BuyerBriefAction.Response run() {
        TrustGate.fieldsOverride = TrustPolicyTestData.fields();
        TrustGate.settingsOverride = TrustPolicyTestData.settings('Boundary');
        BuyerBriefAction.Request rq = new BuyerBriefAction.Request();
        rq.buyerEmail = 'maya.chen57@gmail.example';
        rq.site = 'ENERGY';
        Test.startTest();
        BuyerBriefAction.Response r = BuyerBriefAction.getBuyerBrief(new List<BuyerBriefAction.Request>{ rq })[0];
        Test.stopTest();
        return r;
    }

    @isTest static void briefHasAllowedFactsAndOnlyNamesOfTheRest() {
        Test.setMock(HttpCalloutMock.class, new BoundaryMock());
        BuyerBriefAction.Response r = run();
        System.assertEquals('PERSONALIZED', r.mode);
        System.assert(r.buyerBrief.contains('Platts Oil Price Assessments'), r.buyerBrief);
        System.assert(r.buyerBrief.contains('RatingsDirect'), r.buyerBrief);
        System.assert(r.buyerBrief.contains('Deal value'), r.buyerBrief);
        System.assert(r.buyerBrief.contains('Ratings analyst notes'), r.buyerBrief);
        // No held-back value reaches the model: not the MI deal, not the rep's own renewal terms, not the note.
        for (String secret : new List<String>{ '480', '22%', '36-month', '310', '2027-03-31', 'Outlook under review' }) {
            System.assert(!r.buyerBrief.contains(secret), secret + ' leaked: ' + r.buyerBrief);
        }
    }

    @isTest static void failsClosedWhenTheSourceIsDown() {
        Test.setMock(HttpCalloutMock.class, new DownMock());
        BuyerBriefAction.Response r = run();
        System.assertEquals('GENERIC', r.mode);
        System.assert(!r.buyerBrief.contains('Platts'), r.buyerBrief);
    }
}
