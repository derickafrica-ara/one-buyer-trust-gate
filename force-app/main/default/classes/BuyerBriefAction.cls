/**
 * Agentforce action: Get Buyer Brief. Used by the rep-facing Buyer 360 sales agent.
 *
 * The sales agent reads through the SAME Trust Gate as the buyer-facing agent
 * (OneBuyerViewController.gate: same source, same decide(), same project()). It gets the
 * allowed facts, and only the NAMES of what was held back and who may see it. No held-back
 * value is ever put in front of the model, so a rep cannot talk the agent into another
 * division's deal value or a Ratings analyst note.
 *
 * buyerEmail comes from the page the rep has open (an agent variable), not from chat text.
 */
public with sharing class BuyerBriefAction {

    public class Request {
        @InvocableVariable(label='Buyer email' description='Email of the buyer whose Buyer 360 page the rep has open. Never from the chat text.' required=true)
        public String buyerEmail;
        @InvocableVariable(label='Site' description='The rep\'s division: RATINGS, MI, ENERGY or INDICES.' required=true)
        public String site;
    }

    public class Response {
        @InvocableVariable(label='Mode' description='PERSONALIZED or GENERIC. If GENERIC, there are no buyer facts to share.')
        public String mode;
        @InvocableVariable(label='Buyer brief' description='JSON. may_use: the only buyer facts the agent may state. held_back: names only, with who may see each.')
        public String buyerBrief;
        @InvocableVariable(label='Reasons' description='Why the gate chose this mode.')
        public String reasons;
    }

    @InvocableMethod(label='Get Buyer Brief'
                     description='Returns the policy-safe brief on one buyer for a sales rep: allowed facts across S&P Global divisions, and the names of what is held back.')
    public static List<Response> getBuyerBrief(List<Request> requests) {
        List<Response> out = new List<Response>();
        for (Request rq : requests) {
            out.add(handle(rq));
        }
        return out;
    }

    static Response handle(Request rq) {
        Response res = new Response();
        OneBuyerViewController.Gate g = OneBuyerViewController.gate(rq.buyerEmail, rq.site);
        res.mode = g.ok ? g.mode : 'GENERIC';
        res.reasons = g.ok ? String.join(g.reasons, '; ') : 'gate unavailable (fail closed)';
        List<Object> mayUse = new List<Object>();
        List<Object> heldBack = new List<Object>();
        if (g.ok) {
            for (OneBuyerViewController.Item a : g.allowed) {
                mayUse.add(new Map<String, Object>{
                    'fact' => a.label, 'value' => a.value, 'division' => a.division, 'source' => a.note });
            }
            for (OneBuyerViewController.Item h : g.heldBack) {
                heldBack.add(new Map<String, Object>{
                    'name' => h.label, 'division' => h.division, 'who_may_see' => h.note });
            }
        }
        res.buyerBrief = JSON.serialize(new Map<String, Object>{ 'may_use' => mayUse, 'held_back' => heldBack });
        return res;
    }
}
