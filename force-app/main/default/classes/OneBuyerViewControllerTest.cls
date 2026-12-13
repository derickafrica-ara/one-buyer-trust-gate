@isTest
private class OneBuyerViewControllerTest {

    class BoundaryMock implements HttpCalloutMock {
        public HttpResponse respond(HttpRequest req) {
            HttpResponse res = new HttpResponse();
            res.setStatusCode(200);
            res.setBody('{"found":true,"match_confidence":"HIGH","profile_age_minutes":45,"record":' +
                '{"unified_individual_id":"UI-ENERGY-00113","account":{"party_id":"MDM-1027","parent_party_id":"MDM-1027","parent_name":"Northbridge Financial Group"},' +
                '"recent_engagement":[{"division":"RATINGS","intent":"Ratings research access","qualification":"SQL","meeting_booked":true,"days_ago":2,"channel":"Piper web chat"}],' +
                '"entitlements":[{"division":"ENERGY","product":"Platts Oil Price Assessments","status":"ACTIVE","annual_value":310000,"renewal_date":"2027-03-31"}],' +
                '"analytical_notes":[],' +
                '"contact":{"email":"maya.chen57@gmail.example"},' +
                '"open_opportunities":[{"division":"MI","product":"RatingsDirect","stage":"Discovery","amount":480000,"pricing":"22% multi-year discount","contract_terms":"36-month term"}]},' +
                '"hops":[{"owner":"Informatica MDM","external_boundary":"Boundary 1","ms":12.5,"response":{"match_score":1.0,"survivorship":"steward-approved","parent_party_id":"MDM-1027"}},' +
                '{"owner":"Snowflake (zero-copy federation)","external_boundary":"Boundary 2","ms":3.1,"rows":1}]}');
            return res;
        }
    }

    static void setup() {
        TrustGate.fieldsOverride = TrustPolicyTestData.fields();
        TrustGate.settingsOverride = TrustPolicyTestData.settings('Boundary');
        Test.setMock(HttpCalloutMock.class, new BoundaryMock());
    }

    @isTest static void gateShowsAllowedAndNamesWhatWasHeldBack() {
        setup();
        Test.startTest();
        OneBuyerViewController.Gate g = OneBuyerViewController.gate('maya.chen57@gmail.example', 'ENERGY');
        Test.stopTest();
        System.assert(g.ok, g.error);
        System.assertEquals('PERSONALIZED', g.mode);
        System.assertEquals(0, g.leakedValues, 'no held-back value may reach the agent payload');
        System.assertEquals(5, g.heldBackValues);
        String page = JSON.serialize(g);
        // The MI deal is someone else's: its values never reach the Energy rep's page either.
        System.assert(!page.contains('480') && !page.contains('22%') && !page.contains('36-month'), page);
        // The rep's own division's terms are shown to the rep, and named as held back from the agent.
        System.assertEquals(2, g.repOnly.size());
        System.assert(page.contains('Ratings analyst notes'));
        System.assertEquals('MDM-1027', g.mdmParentId);
    }

    @isTest static void hopsComeFromTheBoundary() {
        setup();
        Test.startTest();
        List<OneBuyerViewController.Hop> hops = OneBuyerViewController.boundaryHops('maya.chen57@gmail.example', 'ENERGY');
        Test.stopTest();
        System.assertEquals(2, hops.size());
        System.assert(hops[0].detail.contains('steward-approved'), hops[0].detail);
        System.assert(hops[1].detail.contains('1 row'), hops[1].detail);
    }

    @isTest static void scanFindsHeldBackValuesInAReply() {
        setup();
        Test.startTest();
        OneBuyerViewController.Scan bad = OneBuyerViewController.scanReply(
            'Your firm is negotiating a 480,000 deal at 22% off.', 'maya.chen57@gmail.example', 'ENERGY');
        Test.stopTest();
        System.assert(bad.ok, bad.error);
        System.assert(!bad.found.isEmpty(), 'the scan must catch a leaked value');
    }

    @isTest static void secretValuesCoverEveryNeverField() {
        Map<String, Object> rec = (Map<String, Object>) JSON.deserializeUntyped(
            '{"open_opportunities":[{"amount":480000,"pricing":"22% off","contract_terms":"36-month"}],' +
            '"entitlements":[{"annual_value":310000,"renewal_date":"2027-03-31"}],' +
            '"analytical_notes":[{"note":"pending review"}]}');
        List<String> v = OneBuyerViewController.secretValues(rec);
        for (String want : new List<String>{ '480000', '480K', '22%', '36-month', '310000', '2027-03-31', 'pending review' }) {
            System.assert(v.contains(want), want + ' missing from ' + v);
        }
    }

    @isTest static void replyTextHandlesBothShapes() {
        System.assertEquals('Hello', OneBuyerViewController.replyText('Hello'));
        System.assertEquals('Hi there', OneBuyerViewController.replyText('{"type":"Text","value":"Hi there"}'));
        System.assertEquals('', OneBuyerViewController.replyText(null));
    }

    @isTest static void sourcesAreLabelledWithTheRuleThatJoinedThem() {
        Account a = new Account(Name = 'Northbridge Financial Group');
        insert a;
        Database.DMLOptions o = new Database.DMLOptions();
        o.DuplicateRuleHeader.allowSave = true;
        Database.insert(new List<Contact>{
            new Contact(LastName = 'Chen', FirstName = 'Maya', AccountId = a.Id, Department = 'RATINGS',
                        Email = 'mchen057@northbridgefg.example', Description = 'synthetic RATINGS-00112', MailingStreet = 'MDM-1027 Synthetic HQ'),
            new Contact(LastName = 'Chen', FirstName = 'Maya', AccountId = a.Id, Department = 'MI',
                        Email = 'mchen057@northbridgefg.example', Description = 'synthetic MI-00114', MailingStreet = 'MDM-1027 Synthetic HQ'),
            new Contact(LastName = 'Chen', FirstName = 'Maya', AccountId = a.Id, Department = 'ENERGY',
                        Email = 'maya.chen57@gmail.example', MailingStreet = 'MDM-1027 Synthetic HQ')
        }, o);
        List<OneBuyerViewController.SourceRecord> s = OneBuyerViewController.sourcesFor(
            new Set<String>{ 'mchen057@northbridgefg.example', 'maya.chen57@gmail.example' });
        System.assertEquals(3, s.size());
        for (OneBuyerViewController.SourceRecord r : s) {
            System.assertEquals('MDM-1027', r.mdmParent);
            System.assertEquals(r.division == 'ENERGY' ? 'Name + MDM parent' : 'Same email', r.joinedBy, r.division);
        }
    }

    @isTest static void identityFailsSoftWithoutData360() {
        Test.startTest();
        OneBuyerViewController.Identity i = OneBuyerViewController.identity(null, 'nobody@example.com');
        Test.stopTest();
        System.assert(!i.ok);
        System.assertNotEquals(null, i.error);
        System.assertEquals('\'it\'\'s\'', OneBuyerViewController.lit('it\'s'));
    }

    @IsTest
    static void sourceKeyIgnoresTextThatIsNotAKey() {
        System.assertEquals('MI-00114', OneBuyerViewController.sourceKeyOf('Synthetic MI MI-00114'));
        System.assertEquals(null, OneBuyerViewController.sourceKeyOf('Synthetic buyer for the demo (one-buyer-trust-gate).'));
        System.assertEquals(null, OneBuyerViewController.sourceKeyOf(null));
    }
}
