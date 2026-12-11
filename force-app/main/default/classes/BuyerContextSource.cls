/**
 * Where the unprojected buyer record comes from. Two implementations:
 *   DataGraphContextSource - the target architecture: Data 360 data graph (Buyer_Context_Enterprise)
 *   BoundaryContextSource  - the reference service, so the agent runs in any Developer Edition
 *                            org before Data 360 is configured
 * Chosen by Trust_Gate_Setting__mdt.Context_Source__c. The gate and projection are the same
 * either way, so swapping sources cannot widen what the model sees.
 */
public interface BuyerContextSource {
    BuyerContextResult fetch(String subjectEmail, String site);
}
