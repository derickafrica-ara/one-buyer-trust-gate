"""Load the evidence-pack synthetic buyers into a demo org as CRM Accounts and Contacts.

Everything loaded is fake (`trustgate.synth`, seed 42): 50 accounts, 1,097 contacts across the
four divisions. Data 360's Salesforce CRM streams (Account_Home, Contact_Home) then carry them
into Individual and Contact Point Email, so identity resolution has real work to do.

Each contact keeps its division in Department and its source record id in Description
("Synthetic demo <source_record_id>"), so the load is idempotent: rows already in the org
(matched on that Description, or on email for the hand-made Maya Chen) are skipped.

Usage:  python scripts/org/load_synthetic.py [--org trustgate] [--dry-run]
"""
from __future__ import annotations

import argparse
import csv
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from trustgate import synth  # noqa: E402

TAG = "Synthetic demo"


def sf(*args: str) -> dict:
    out = subprocess.run(["sf", *args, "--json"], capture_output=True, text=True)
    try:
        data = json.loads(out.stdout)
    except json.JSONDecodeError:
        sys.exit(f"sf {' '.join(args[:3])} failed:\n{out.stderr[-2000:]}")
    if data.get("status", 0) != 0:
        sys.exit(f"sf {' '.join(args[:3])} failed: {data.get('message')}")
    return data["result"]


def query(org: str, soql: str) -> list[dict]:
    return sf("data", "query", "--target-org", org, "--query", soql)["records"]


def bulk_insert(org: str, sobject: str, rows: list[dict], fields: list[str], tmp: Path) -> None:
    if not rows:
        print(f"  {sobject}: nothing new to load")
        return
    path = tmp / f"{sobject}.csv"
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    res = sf("data", "import", "bulk", "--target-org", org, "--sobject", sobject,
             "--file", str(path), "--wait", "10", "--line-ending", "LF")
    ok = res.get("processedRecords", len(rows)) - res.get("failedRecords", 0)
    print(f"  {sobject}: {ok} loaded, {res.get('failedRecords', 0)} failed")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--org", default="trustgate")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    contacts = synth.contacts()
    companies = sorted({c["company"] for c in contacts})
    print(f"synthetic set: {len(companies)} accounts, {len(contacts)} contacts")
    if a.dry_run:
        return

    have_acct = {r["Name"]: r["Id"] for r in query(a.org, "SELECT Id, Name FROM Account")}
    with tempfile.TemporaryDirectory() as d:
        tmp = Path(d)
        new_accts = [{"Name": n, "Description": TAG} for n in companies if n not in have_acct]
        bulk_insert(a.org, "Account", new_accts, ["Name", "Description"], tmp)
        have_acct = {r["Name"]: r["Id"] for r in query(a.org, "SELECT Id, Name FROM Account")}

        existing = query(a.org, "SELECT Description, Email FROM Contact")
        seen_desc = {r["Description"] for r in existing if r.get("Description")}
        seen_email = {(r.get("Email") or "").lower() for r in existing}
        new_contacts = []
        for c in contacts:
            desc = f"{TAG} {c['source_record_id']}"
            if desc in seen_desc:
                continue
            # the hand-made Maya Chen (Energy, personal email) already stands for ENERGY-00113
            if c["planted_case"] == "personal_email" and c["email"].lower() in seen_email \
                    and c["first_name"] == "Maya":
                continue
            new_contacts.append({
                "FirstName": c["first_name"], "LastName": c["last_name"], "Email": c["email"],
                "Department": c["division"], "Description": desc,
                "AccountId": have_acct[c["company"]],
            })
        bulk_insert(a.org, "Contact", new_contacts,
                    ["FirstName", "LastName", "Email", "Department", "Description", "AccountId"], tmp)

    n = sf("data", "query", "--target-org", a.org, "--query",
           "SELECT COUNT() FROM Contact WHERE Description LIKE 'Synthetic demo%'")["totalSize"]
    print(f"{n} synthetic contacts in the org.")
    print("Data 360 Data 360 picks these up on the next Contact_Home / Account_Home refresh.")


if __name__ == "__main__":
    main()
