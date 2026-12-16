"""Load the synthetic revenue data (trustgate/revenue_synth.py) into the demo org.

Adds Campaigns, Opportunities, Leads and Cases on top of the 50 firms and 1,097 contacts that
scripts/org/load_synthetic.py loaded. Everything is fake and tagged "Synthetic demo <key>" in
Description, so the load is idempotent: rows whose key is already in the org are skipped.

Data 360 picks the rows up on the next refresh of the Salesforce CRM data streams
(Campaign_Home, Opportunity_Home, Lead_Home, Case_Home). Create any missing stream first:
Data Cloud > Data Streams > New > Salesforce CRM > pick the object (standard data kit mapping).

Usage:  python scripts/semantic/load_revenue.py [--org trustgate] [--dry-run]
"""
from __future__ import annotations

import argparse
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts" / "org"))
from trustgate import revenue_synth as rs  # noqa: E402
from load_synthetic import bulk_insert, query  # noqa: E402

KEY = re.compile(r"Synthetic demo ((?:CMP|OPP|LEAD|CASE)-[\w-]+)")


def existing_keys(org: str, sobject: str) -> dict[str, str]:
    rows = query(org, f"SELECT Id, Description FROM {sobject}")
    out = {}
    for r in rows:
        m = KEY.search(r.get("Description") or "")
        if m:
            out[m.group(1)] = r["Id"]
    return out


def strip(rows: list[dict], fields: list[str]) -> list[dict]:
    return [{f: r[f] for f in fields} for r in rows]


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--org", default="trustgate")
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args()

    camps, opps, leads, cases = rs.campaigns(), rs.opportunities(), rs.leads(), rs.cases()
    print("Synthetic revenue set:", rs.summary())
    if a.dry_run:
        return

    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        # 1. Campaigns (one Piper site + one field motion per division)
        have = existing_keys(a.org, "Campaign")
        f = ["Name", "Type", "Status", "IsActive", "StartDate", "BudgetedCost", "ActualCost", "Description"]
        bulk_insert(a.org, "Campaign", strip([c for c in camps if c["key"] not in have], f), f, tmp)
        camp_id = existing_keys(a.org, "Campaign")

        # 2. Opportunities on the existing firms
        acct = {r["Name"]: r["Id"] for r in query(a.org, "SELECT Id, Name FROM Account")}
        missing = sorted({o["account"] for o in opps} - set(acct))
        if missing:
            sys.exit(f"Accounts missing (run scripts/org/load_synthetic.py first): {missing[:5]}")
        have = existing_keys(a.org, "Opportunity")
        f = ["Name", "AccountId", "CampaignId", "StageName", "CloseDate", "Amount", "Probability", "Type",
             "LeadSource", "Description"]
        new = [{**o, "AccountId": acct[o["account"]], "CampaignId": camp_id.get(o["campaign"], "")}
               for o in opps if o["key"] not in have]
        bulk_insert(a.org, "Opportunity", strip(new, f), f, tmp)

        # 3. Piper-captured leads
        have = existing_keys(a.org, "Lead")
        f = ["FirstName", "LastName", "Company", "Email", "Status", "LeadSource", "Rating", "Title", "Industry",
             "Description"]
        bulk_insert(a.org, "Lead", strip([l for l in leads if l["key"] not in have], f), f, tmp)

        # 4. Cases on existing contacts (matched by their source record id in Description)
        contact = {}
        for r in query(a.org, "SELECT Id, AccountId, Description FROM Contact"):
            if (r.get("Description") or "").startswith("Synthetic demo "):
                contact[r["Description"].replace("Synthetic demo ", "").strip()] = r
        have = existing_keys(a.org, "Case")
        f = ["Subject", "Type", "Origin", "Priority", "Status", "Reason", "Description", "AccountId", "ContactId"]
        new = []
        for c in cases:
            if c["key"] in have:
                continue
            ct = contact.get(c["contact_source_id"])
            new.append({**c, "ContactId": ct["Id"] if ct else "",
                        "AccountId": (ct or {}).get("AccountId") or acct.get(c["account"], "")})
        bulk_insert(a.org, "Case", strip(new, f), f, tmp)

    for s in ("Campaign", "Opportunity", "Lead", "Case"):
        print(f"  {s}: {len(existing_keys(a.org, s))} synthetic rows in the org")
    print("Next: refresh the CRM data streams in Data Cloud, then run scripts/semantic/build_model.py.")


if __name__ == "__main__":
    main()
