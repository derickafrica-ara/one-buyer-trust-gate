/**
 * Reference-service source: POST callout:Trust_Gate_Boundary/context/v1/buyer.
 * The bearer token is injected by the External Credential; it never appears in Apex,
 * in a prompt, or in a log line.
 */
public with sharing class BoundaryContextSource implements BuyerContextSource {

    public BuyerContextResult fetch(String subjectEmail, String site) {
        BuyerContextResult r = new BuyerContextResult();
        HttpRequest req = new HttpRequest();
        req.setEndpoint('callout:Trust_Gate_Boundary/context/v1/buyer');
        req.setMethod('POST');
        req.setHeader('Content-Type', 'application/json');
        req.setTimeout(5000);
        req.setBody(JSON.serialize(new Map<String, Object>{ 'subject_email' => subjectEmail, 'site' => site }));
        try {
            HttpResponse res = new Http().send(req);
            if (res.getStatusCode() != 200) {
                r.error = 'boundary returned ' + res.getStatusCode() + ' ' + String.valueOf(res.getBody()).left(120);
                return r;
            }
            Map<String, Object> body = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
            r.found = body.get('found') == true;
            r.record = (Map<String, Object>) body.get('record');
            r.matchConfidence = (String) body.get('match_confidence');
            r.profileAgeMinutes = body.get('profile_age_minutes') == null
                ? null : Integer.valueOf(body.get('profile_age_minutes'));
        } catch (Exception e) {
            r.error = e.getTypeName() + ': ' + e.getMessage();
        }
        return r;
    }
}
