"""Load the evidence-pack synthetic buyers into a demo org as CRM Accounts and Contacts.

Everything loaded is fake (`trustgate.synth`, seed 42): 50 accounts, 1,097 contacts across the
four divisions. Data 360's Salesforce CRM streams (Account_Home, Contact_Home) then carry them
into Individual and Contact Point Email, so identity resolution has real work to do.

Each contact keeps its division in Department and its source record id in Description
("Synthetic demo <source_record_id>"), so the load is idempotent: rows already in the org
(matched on that Description, or on email for the hand-made Maya Chen) are skipped.

--update-mdm writes each contact's firm (its MDM parent, `mdm_parent_id`) into the Mailing
address as a synthetic HQ address, so a Data 360 match rule can test "same firm". Data 360
rejects name + Primary Account as too weak a rule, but accepts its standard name + address
shape (Address Line 1, City, Country), so the firm travels as an address.

Usage:  python scripts/org/load_synthetic.py [--org trustgate] [--dry-run] [--update-mdm]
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
    out = subprocess.run(["sf", "data", "import", "bulk", "--target-org", org, "--sobject", sobject,
                          "--file", str(path), "--wait", "10", "--line-ending", "LF", "--json"],
                         capture_output=True, text=True)
    data = json.loads(out.stdout or "{}")
    if data.get("status", 0) != 0 and "failed to process" not in (data.get("message") or ""):
        sys.exit(f"sf data import bulk failed: {data.get('message')}")
    print(f"  {sobject}: bulk job done ({data.get('message') or 'no failures'})")


def insert_allowing_duplicates(org: str, rows: list[dict], tmp: Path) -> None:
    """Insert contacts the org's standard duplicate rule blocked in bulk.

    The same synthetic person has a record in several divisions (the point of the set), and
    the standard Contact duplicate rule blocks a few of them. Bulk API 2.0 cannot set
    allowSave, so these go through anonymous Apex with DuplicateRuleHeader.allowSave = true.
    The org's duplicate rules are not changed.
    """
    if not rows:
        return
    lit = lambda v: "'" + str(v).replace("\\", "\\\\").replace("'", "\\'") + "'"
    lines = ["List<Contact> cs = new List<Contact>();"]
    for r in rows:
        lines.append("cs.add(new Contact(" + ", ".join(f"{k}={lit(v)}" for k, v in r.items()) + "));")
    lines += ["Database.DMLOptions o = new Database.DMLOptions();",
              "o.DuplicateRuleHeader.allowSave = true;",
              "Database.SaveResult[] rs = Database.insert(cs, o);",
              "Integer ok = 0; for (Database.SaveResult s : rs) { if (s.isSuccess()) ok++; "
              "else System.debug(LoggingLevel.ERROR, 'LOADFAIL ' + s.getErrors()[0].getMessage()); }",
              "System.debug(LoggingLevel.ERROR, 'LOADOK ' + ok);"]
    path = tmp / "dupes.apex"
    path.write_text("\n".join(lines) + "\n")
    out = subprocess.run(["sf", "apex", "run", "--target-org", org, "--file", str(path)],
                         capture_output=True, text=True)
    msgs = [l.split("|")[-1] for l in out.stdout.splitlines() if "USER_DEBUG" in l and ("LOADOK" in l or "LOADFAIL" in l)]
    print(f"  Contact (duplicate-rule fallback, {len(rows)} rows): {'; '.join(msgs) or out.stdout[-500:]}")


def firm_address(mdm_parent_id: str) -> dict:
    """A synthetic HQ address that stands for the firm (MDM parent). Fake, one per parent."""
    return {"MailingStreet": f"{mdm_parent_id} Synthetic HQ", "MailingCity": "New York",
            "MailingCountry": "United States"}


def update_mdm(org: str, contacts: list[dict], tmp: Path) -> None:
    """Write each synthetic contact's MDM parent into its Mailing address (see module doc)."""
    by_desc = {f"{TAG} {c['source_record_id']}": c for c in contacts}
    maya = next(c for c in contacts if c["planted_case"] == "personal_email" and c["first_name"] == "Maya")
    rows = []
    for r in query(org, "SELECT Id, Email, Description, MailingStreet FROM Contact"):
        c = by_desc.get(r.get("Description") or "")
        if c is None and (r.get("Email") or "").lower() == maya["email"].lower():
            c = maya  # the hand-made Maya Chen stands for this record
        if c is None:
            continue
        addr = firm_address(c["mdm_parent_id"])
        if r.get("MailingStreet") != addr["MailingStreet"]:
            rows.append({"Id": r["Id"], **addr})
    if not rows:
        print("  Contact: firm addresses already set")
        return
    fields = ["Id", "MailingStreet", "MailingCity", "MailingCountry"]
    path = tmp / "firm.csv"
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    out = subprocess.run(["sf", "data", "update", "bulk", "--target-org", org, "--sobject", "Contact",
                          "--file", str(path), "--wait", "10", "--line-ending", "LF", "--json"],
                         capture_output=True, text=True)
    data = json.loads(out.stdout or "{}")
    print(f"  Contact firm address: {len(rows)} rows, {data.get('message') or 'no failures'}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--org", default="trustgate")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--update-mdm", action="store_true",
                    help="write each contact's MDM parent into its Mailing address, then exit")
    a = ap.parse_args()

    contacts = synth.contacts()
    companies = sorted({c["company"] for c in contacts})
    print(f"synthetic set: {len(companies)} accounts, {len(contacts)} contacts")
    if a.dry_run:
        return
    if a.update_mdm:
        with tempfile.TemporaryDirectory() as d:
            update_mdm(a.org, contacts, Path(d))
        n = sum(1 for r in query(a.org, "SELECT MailingStreet FROM Contact")
                if (r.get("MailingStreet") or "").endswith("Synthetic HQ"))
        print(f"{n} contacts carry a firm address. Refresh Contact_Home, then rerun the ruleset.")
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
        loaded = {r["Description"] for r in query(a.org, "SELECT Description FROM Contact")
                  if r.get("Description")}
        insert_allowing_duplicates(a.org, [c for c in new_contacts if c["Description"] not in loaded], tmp)

    # Description is long text and cannot be filtered in SOQL; count client-side.
    n = sum(1 for r in query(a.org, "SELECT Description FROM Contact")
            if (r.get("Description") or "").startswith(TAG))
    print(f"{n} synthetic contacts in the org.")
    print("Data 360 picks these up on the next Contact_Home / Account_Home refresh.")


if __name__ == "__main__":
    main()
