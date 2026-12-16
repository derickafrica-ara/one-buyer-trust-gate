"""Synthetic revenue data for the semantic model demo. Everything here is fake (seed 2026).

The trust-gate org already holds 50 firms (Account) and 1,097 division contacts (Contact),
loaded by scripts/org/load_synthetic.py. This module adds what an analytics layer needs on
top of them, per division: campaigns (one per Piper site, one per field/event motion),
opportunities, Piper-captured leads and service cases.

Division travels in standard fields, so the Salesforce CRM data kit maps it to the standard
DMOs without custom fields:
  Campaign.Name        "<Division> · <Motion>"          e.g. "Energy · Piper web chat"
  Opportunity.LeadSource / Lead.LeadSource  "<Channel> · <Division>"  e.g. "Piper · Energy"
  Case.Type            "<Division>"
The semantic model derives Division and Channel from these with calculated dimensions.

Northbridge Financial Group (MDM-1027) gets fixed rows that match Buyer 360 / Account 360:
MI RatingsDirect in Discovery, MI Capital IQ Pro renewal (Q1), Energy Platts Oil won since
2016 (renewed 2025), Energy Platts API trial, no Indices contract.
"""
from __future__ import annotations

import datetime as dt
import random

from trustgate import synth

TAG = "Synthetic demo"
TODAY = dt.date(2026, 12, 15)
NORTHBRIDGE = "Northbridge Financial Group"

DIVISIONS = {  # code -> (label, products, amount range USD)
    "RATINGS": ("Ratings", ["Issuer credit rating", "Rating evaluation service", "Structured finance rating",
                            "Second-party opinion (sustainable finance)"], (40_000, 450_000)),
    "MI": ("Market Intelligence", ["Capital IQ Pro", "RatingsDirect", "Credit Analytics", "Visible Alpha",
                                   "Xpressfeed data feed"], (60_000, 900_000)),
    "ENERGY": ("Energy", ["Platts Oil price assessments", "Platts Dimensions Pro", "Platts API",
                          "Platts LNG analytics", "Energy transition scenarios"], (30_000, 600_000)),
    "INDICES": ("Indices", ["S&P 500 benchmark licence", "ESG index data", "Custom index",
                            "Fixed income index licence"], (50_000, 1_200_000)),
}
CHANNELS = ["Piper", "Field", "Event", "Partner"]
CHANNEL_W = [0.38, 0.37, 0.15, 0.10]
OPEN_STAGES = ["Prospecting", "Qualification", "Needs Analysis", "Value Proposition",
               "Id. Decision Makers", "Proposal/Price Quote", "Negotiation/Review"]
STAGE_PROB = {"Prospecting": 10, "Qualification": 10, "Needs Analysis": 20, "Value Proposition": 50,
              "Id. Decision Makers": 60, "Proposal/Price Quote": 75, "Negotiation/Review": 90,
              "Closed Won": 100, "Closed Lost": 0}
TYPES = ["New Customer", "Existing Customer - Upgrade", "Existing Customer - Replacement"]
WIN_RATE = {"Piper": 0.46, "Field": 0.34, "Event": 0.26, "Partner": 0.30}  # Synthetic story: warm Piper leads win more
LEAD_STATUS = ["Open - Not Contacted", "Working - Contacted", "Closed - Converted", "Closed - Not Converted"]
CASE_REASONS = ["Data access / entitlement", "Login and SSO", "Methodology question", "Data correction request",
                "Billing", "API / feed delivery"]
CASE_STATUS = ["New", "Working", "Escalated", "Closed"]


def label(code: str) -> str:
    return DIVISIONS[code][0]


def campaigns() -> list[dict]:
    rows = []
    for code, (name, _, _) in DIVISIONS.items():
        rows.append({"key": f"CMP-{code}-PIPER", "Name": f"{name} · Piper web chat", "Type": "Other",
                     "Status": "In Progress", "IsActive": "true", "StartDate": "2025-01-01",
                     "BudgetedCost": 180_000, "ActualCost": 164_000,
                     "Description": f"{TAG} CMP-{code}-PIPER. Piper (Qualified) SDR agent on the {name} website."})
        rows.append({"key": f"CMP-{code}-FIELD", "Name": f"{name} · Field and events", "Type": "Conference",
                     "Status": "In Progress", "IsActive": "true", "StartDate": "2025-01-01",
                     "BudgetedCost": 420_000, "ActualCost": 401_000,
                     "Description": f"{TAG} CMP-{code}-FIELD. Field sales, conferences and webinars for {name}."})
    return rows


def _date(rng: random.Random, start: dt.date, end: dt.date) -> dt.date:
    return start + dt.timedelta(days=rng.randrange((end - start).days + 1))


def _amount(rng: random.Random, code: str) -> int:
    lo, hi = DIVISIONS[code][2]
    return int(round(rng.triangular(lo, hi, lo + (hi - lo) * 0.25), -3))


def opportunities() -> list[dict]:
    rng = random.Random(2026)
    firms = sorted({c["company"] for c in synth.contacts()} - {NORTHBRIDGE})
    rows: list[dict] = []
    n = 0
    for firm in firms:
        # each firm buys from 1-4 divisions: this is the cross-sell signal the model measures
        divs = rng.sample(list(DIVISIONS), k=rng.choices([1, 2, 3, 4], weights=[30, 35, 25, 10])[0])
        for code in divs:
            for _ in range(rng.randint(1, 4)):
                n += 1
                channel = rng.choices(CHANNELS, CHANNEL_W)[0]
                product = rng.choice(DIVISIONS[code][1])
                close = _date(rng, dt.date(2025, 1, 15), dt.date(2027, 3, 31))
                if close <= TODAY:
                    stage = "Closed Won" if rng.random() < WIN_RATE[channel] else "Closed Lost"
                else:
                    stage = rng.choice(OPEN_STAGES)
                rows.append(_opp(f"OPP-{n:04d}", firm, code, product, channel, stage, close,
                                 _amount(rng, code), rng.choice(TYPES)))
    # Northbridge: fixed rows that match Account 360 (Synthetic)
    nb = [("OPP-NB-01", "ENERGY", "Platts Oil price assessments", "Field", "Closed Won", "2025-03-31", 240_000, "Existing Customer - Replacement"),
          ("OPP-NB-02", "MI", "Capital IQ Pro", "Field", "Closed Won", "2025-02-28", 310_000, "Existing Customer - Replacement"),
          ("OPP-NB-03", "MI", "Capital IQ Pro", "Field", "Negotiation/Review", "2027-02-26", 335_000, "Existing Customer - Replacement"),
          ("OPP-NB-04", "MI", "RatingsDirect", "Piper", "Needs Analysis", "2027-03-31", 420_000, "Existing Customer - Upgrade"),
          ("OPP-NB-05", "ENERGY", "Platts API", "Piper", "Value Proposition", "2027-01-29", 95_000, "Existing Customer - Upgrade")]
    for key, code, product, channel, stage, close, amt, typ in nb:
        rows.append(_opp(key, NORTHBRIDGE, code, product, channel, stage, dt.date.fromisoformat(close), amt, typ))
    return rows


def _opp(key, firm, code, product, channel, stage, close, amount, typ) -> dict:
    return {"key": key, "account": firm, "campaign": f"CMP-{code}-{'PIPER' if channel == 'Piper' else 'FIELD'}",
            "Name": f"{firm} · {label(code)} · {product}", "StageName": stage,
            "CloseDate": close.isoformat(), "Amount": amount, "Probability": STAGE_PROB[stage],
            "Type": typ, "LeadSource": f"{channel} · {label(code)}",
            "Description": f"{TAG} {key}. Division {code}."}


def leads() -> list[dict]:
    """Piper-captured leads: buyers who chatted on a division site but are not yet a Contact there."""
    rng = random.Random(4242)
    firms = sorted({c["company"] for c in synth.contacts()})
    rows = []
    for i in range(1, 321):
        code = rng.choices(list(DIVISIONS), weights=[28, 30, 26, 16])[0]
        first, last = rng.choice(synth.FIRST), rng.choice(synth.LAST)
        firm = rng.choice(firms)
        status = rng.choices(LEAD_STATUS, weights=[22, 30, 26, 22])[0]
        rows.append({"key": f"LEAD-{i:04d}", "FirstName": first, "LastName": last, "Company": firm,
                     "Email": f"{first[0].lower()}{last.lower()}.lead{i:04d}@{code.lower()}-piper.example",
                     "Status": status, "LeadSource": f"Piper · {label(code)}",
                     "Rating": rng.choices(["Hot", "Warm", "Cold"], weights=[20, 45, 35])[0],
                     "Title": rng.choice(["Credit Analyst", "Portfolio Manager", "Head of Research", "Quant Analyst",
                                          "Commodities Trader", "Risk Manager", "Data Procurement Lead"]),
                     "Industry": "Finance",
                     "Description": f"{TAG} {f'LEAD-{i:04d}'}. Division {code}. Captured by Piper on the {label(code)} site."})
    return rows


def cases() -> list[dict]:
    rng = random.Random(777)
    contacts = synth.contacts()
    rows = []
    for i in range(1, 121):
        c = rng.choice(contacts)
        code = c["division"]
        opened = _date(rng, dt.date(2026, 1, 5), TODAY)
        status = "Closed" if opened < TODAY - dt.timedelta(days=21) or rng.random() < 0.5 else rng.choice(CASE_STATUS[:3])
        rows.append({"key": f"CASE-{i:04d}", "contact_source_id": c["source_record_id"], "account": c["company"],
                     "Subject": f"{label(code)} · {rng.choice(CASE_REASONS)}", "Type": label(code),
                     "Origin": rng.choices(["Web", "Email", "Phone"], weights=[50, 35, 15])[0],
                     "Priority": rng.choices(["Low", "Medium", "High"], weights=[35, 45, 20])[0],
                     "Status": status, "Reason": "Other",
                     "Description": f"{TAG} CASE-{i:04d}. Division {code}. Opened {opened.isoformat()}."})
    return rows


def summary() -> dict:
    opps = opportunities()
    won = [o for o in opps if o["StageName"] == "Closed Won"]
    closed = [o for o in opps if o["StageName"].startswith("Closed")]
    open_ = [o for o in opps if not o["StageName"].startswith("Closed")]
    firms_divs: dict[str, set] = {}
    for o in won:
        firms_divs.setdefault(o["account"], set()).add(o["LeadSource"].split(" · ")[1])
    return {"campaigns": len(campaigns()), "opportunities": len(opps), "leads": len(leads()), "cases": len(cases()),
            "open_pipeline_usd": sum(o["Amount"] for o in open_), "won_usd": sum(o["Amount"] for o in won),
            "win_rate": round(len(won) / len(closed), 3),
            "avg_divisions_per_customer": round(sum(map(len, firms_divs.values())) / len(firms_divs), 2)}


if __name__ == "__main__":
    import json
    print(json.dumps(summary(), indent=2))
