// Check 3: ConnectApi.CdpQuery lookup-key syntax and response envelope for the data graph.
// Set graphName and lookup to match the data graph you built in Data 360 (Data Graphs > your graph).
String graphName = 'Buyer_Context_Enterprise';
String lookup = '[ssot__ContactPointEmail__dlm.ssot__EmailAddress__c=maya.chen57@gmail.example]';
try {
    ConnectApi.CdpQueryOutput out = ConnectApi.CdpQuery.getDataGraphDataWithLookupKeys(graphName, lookup);
    System.debug(LoggingLevel.ERROR, 'CHECK3 raw=' + JSON.serialize(out).left(3000));
} catch (Exception e) {
    System.debug(LoggingLevel.ERROR, 'CHECK3 error=' + e.getTypeName() + ': ' + e.getMessage());
}
BuyerContextResult parsed = new DataGraphContextSource().fetch('maya.chen57@gmail.example', 'ENERGY');
System.debug(LoggingLevel.ERROR, 'CHECK3 parsed found=' + parsed.found + ' error=' + parsed.error);
