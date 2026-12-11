/** What a BuyerContextSource returns: the raw record plus identity signals. Never sent to a model. */
public with sharing class BuyerContextResult {
    public Boolean found = false;
    public Map<String, Object> record;
    public String matchConfidence;
    public Integer profileAgeMinutes;
    public String error;
}
