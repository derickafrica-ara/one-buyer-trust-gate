// Buyer 360 checks: the four live calls the page makes, as the logged-in admin.
// Pass: B360 identity ok=true sources=3 exact=2; gate mode=PERSONALIZED leaked=0; hops=2; agent ok=true.
String email = 'maya.chen57@gmail.example';
OneBuyerViewController.Identity i = OneBuyerViewController.identity(null, email);
System.debug(LoggingLevel.ERROR, 'B360 identity ok=' + i.ok + ' error=' + i.error + ' unified=' + i.unifiedId +
    ' sources=' + i.sources.size() + ' exact=' + i.exactProfilesForBuyer + ' tunedTotal=' + i.tunedProfilesTotal +
    ' exactTotal=' + i.exactProfilesTotal + ' records=' + i.sourceRecordsTotal + ' ms=' + i.queryMs);
for (OneBuyerViewController.SourceRecord s : i.sources) {
    System.debug(LoggingLevel.ERROR, 'B360 source ' + s.division + ' ' + s.sourceKey + ' ' + s.joinedBy + ' ' + s.mdmParent);
}
OneBuyerViewController.Gate g = OneBuyerViewController.gate(email, 'ENERGY');
System.debug(LoggingLevel.ERROR, 'B360 gate reasons=' + g.reasons);
System.debug(LoggingLevel.ERROR, 'B360 gate ok=' + g.ok + ' error=' + g.error + ' mode=' + g.mode + ' allowed=' + g.allowed.size() +
    ' heldBack=' + g.heldBack.size() + ' leaked=' + g.leakedValues + ' of ' + g.heldBackValues);
List<OneBuyerViewController.Hop> hops = OneBuyerViewController.boundaryHops(email, 'ENERGY');
System.debug(LoggingLevel.ERROR, 'B360 hops=' + hops.size() + (hops.isEmpty() ? ' (restart the boundary: make boundary-restart)' : ' ' + hops[0].detail));
OneBuyerViewController.AgentTurn t = OneBuyerViewController.askAgent('Hi, I\'m looking at oil price benchmarks for our credit risk team.', null, 'buyer');
System.debug(LoggingLevel.ERROR, 'B360 agent ok=' + t.ok + ' ms=' + t.ms + ' error=' + t.error + ' reply=' + t.reply);
OneBuyerViewController.AgentTurn st = OneBuyerViewController.askAgent('Brief me on Maya Chen before I call her.', null, 'sales');
System.debug(LoggingLevel.ERROR, 'B360 sales agent ok=' + st.ok + ' ms=' + st.ms + ' error=' + st.error + ' reply=' + st.reply);
