// Check 1: Named Credential + External Credential header formula.
// Expect: mode=PERSONALIZED. A 401 from the boundary means the Authorization formula or token is wrong.
BuyerContextAction.Request r = new BuyerContextAction.Request();
r.verifiedEmail = 'maya.chen57@gmail.example';
r.verifiedSession = true;
r.site = 'ENERGY';
BuyerContextAction.Response res = BuyerContextAction.getBuyerContext(new List<BuyerContextAction.Request>{ r })[0];
System.debug(LoggingLevel.ERROR, 'CHECK1 mode=' + res.mode + ' reasons=' + res.reasons);
System.debug(LoggingLevel.ERROR, 'CHECK1 context=' + res.buyerContext);
