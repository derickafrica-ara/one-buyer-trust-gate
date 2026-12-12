// Check 3: the data graph lookup DataGraphContextSource uses, end to end, for the synthetic buyer.
// Hop 1: Data 360 SQL, email -> unified individual ID. Hop 2: graph lookup by that ID.
// Names match the demo org: graph Buyer_Context_Enterprise, identity resolution ruleset ID TGEM.
String graphName = 'Buyer_Context_Enterprise';
String email = 'maya.chen57@gmail.example';
try {
    ConnectApi.CdpQueryInput q = new ConnectApi.CdpQueryInput();
    q.sql = 'SELECT DISTINCT ssot__PartyId__c FROM UnifiedssotContactPointEmailTgem__dlm ' +
        'WHERE ssot__EmailAddress__c = \'' + email + '\' LIMIT 2';
    ConnectApi.CdpQueryOutputV2 ids = ConnectApi.CdpQuery.queryAnsiSqlV2(q);
    System.debug(LoggingLevel.ERROR, 'CHECK3 unified ids=' + ids.data.size());
    String unifiedId = String.valueOf(ids.data[0].rowData[0]);
    String lookup = '[UnifiedssotIndividualTgem__dlm.ssot__Id__c=' + unifiedId + ']';
    System.debug(LoggingLevel.ERROR, 'CHECK3 lookup=' + lookup);
    ConnectApi.CdpQueryOutput out = ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys(graphName, lookup);
    // JSON.serialize(out) throws once the result has rows; read the string form instead.
    System.debug(LoggingLevel.ERROR, 'CHECK3 raw=' + ('' + out.data).left(3000));
} catch (Exception e) {
    System.debug(LoggingLevel.ERROR, 'CHECK3 error=' + e.getTypeName() + ': ' + e.getMessage());
}
BuyerContextResult parsed = new DataGraphContextSource().fetch(email, 'ENERGY');
System.debug(LoggingLevel.ERROR, 'CHECK3 parsed found=' + parsed.found + ' error=' + parsed.error +
    ' confidence=' + parsed.matchConfidence + ' ageMin=' + parsed.profileAgeMinutes);
