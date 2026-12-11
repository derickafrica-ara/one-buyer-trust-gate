/**
 * Agentforce action: Get Buyer Context.
 *
 * The agent calls this once at the start of a conversation. It returns either a projected,
 * policy-safe context (PERSONALIZED) or nothing (GENERIC). The model never sees the raw
 * record, so it cannot be talked into revealing a field it was never given.
 *
 * verifiedSession MUST come from the channel (Web SDK + customer IdP), never from the visitor's
 * own words. In Agent Script it is a linked variable, not a reasoning input.
 */
public with sharing class BuyerContextAction {

    public class Request {
        @InvocableVariable(label='Verified email' description='Email from the verified session (customer IdP). Never from the chat text.' required=false)
        public String verifiedEmail;
        @InvocableVariable(label='Verified session' description='True only when the channel asserts a verified login.' required=true)
        public Boolean verifiedSession;
        @InvocableVariable(label='Site' description='Division site the chat is on: RATINGS, MI, ENERGY or INDICES.' required=true)
        public String site;
    }

    public class Response {
        @InvocableVariable(label='Mode' description='PERSONALIZED or GENERIC. If GENERIC, treat the visitor as new.')
        public String mode;
        @InvocableVariable(label='Buyer context' description='Policy-projected JSON. The only buyer facts the agent may use. Empty when GENERIC.')
        public String buyerContext;
        @InvocableVariable(label='Reasons' description='Why the gate chose this mode.')
        public String reasons;
    }

    @InvocableMethod(label='Get Buyer Context'
                     description='Returns policy-safe context about a verified returning buyer across S&P Global divisions, or GENERIC.')
    public static List<Response> getBuyerContext(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request rq : requests) {
            out.add(handle(rq));
        }
        return out;
    }

    @TestVisible static BuyerContextSource sourceOverride;

    static BuyerContextSource source() {
        if (sourceOverride != null) { return sourceOverride; }
        return TrustGate.settings().Context_Source__c == 'DataGraph'
            ? (BuyerContextSource) new DataGraphContextSource()
            : (BuyerContextSource) new BoundaryContextSource();
    }

    static Response handle(Request rq) {
        Response res = new Response();
        if (rq.verifiedSession != true || String.isBlank(rq.verifiedEmail)) {
            return finish(res, TrustGate.decide(false, null, null), null);
        }
        BuyerContextResult r = source().fetch(rq.verifiedEmail, rq.site);
        if (!r.found || r.record == null) {
            TrustGate.Decision closed = new TrustGate.Decision();
            closed.mode = 'GENERIC';
            closed.reasons.add(r.error != null ? 'context unavailable (fail closed)' : 'no profile found');
            return finish(res, closed, null);
        }
        TrustGate.Decision d = TrustGate.decide(true, r.matchConfidence, r.profileAgeMinutes);
        TrustGate.Projection p = TrustGate.project(r.record, 'agentforce_data_graph');
        return finish(res, d, d.personalize() ? p.record : null);
    }

    static Response finish(Response res, TrustGate.Decision d, Map<String, Object> projected) {
        res.mode = d.mode;
        res.reasons = String.join(d.reasons, '; ');
        res.buyerContext = projected == null ? '' : JSON.serialize(projected);
        return res;
    }
}
