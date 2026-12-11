// Check 1: Named Credential + External Credential header formula.
// Step A calls the boundary directly so any failure shows its real cause (401 = header/token, CalloutException = URL/credential access).
BuyerContextResult raw = new BoundaryContextSource().fetch('maya.chen57@gmail.example', 'ENERGY');
System.debug(LoggingLevel.ERROR, 'CHECK1 boundary found=' + raw.found + ' confidence=' + raw.matchConfidence + ' error=' + raw.error);
// Step B runs the full action. Expect: mode=PERSONALIZED.
BuyerContextAction.Request r = new BuyerContextAction.Request();
r.verifiedEmail = 'maya.chen57@gmail.example';
r.verifiedSession = true;
r.site = 'ENERGY';
BuyerContextAction.Response res = BuyerContextAction.getBuyerContext(new List<BuyerContextAction.Request>{ r })[0];
System.debug(LoggingLevel.ERROR, 'CHECK1 mode=' + res.mode + ' reasons=' + res.reasons);
System.debug(LoggingLevel.ERROR, 'CHECK1 context=' + res.buyerContext);
