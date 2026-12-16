"""Build the "S&P One Buyer Revenue" semantic model in Data 360 (Tableau Semantics authoring API).

Reads semantic/one_buyer_revenue.yaml, probes the org's DMOs with Data 360 SQL to pick the real
object and field API names, then creates, in order: the model with its data objects, the
relationships, calculated dimensions, calculated measurements and metrics. Every request and
response is saved under .trustgate/semantic/ so a failed step can be read and fixed.

Usage:
  python scripts/semantic/build_model.py [--org trustgate] [--probe-only] [--recreate]
         [--steps model,relationships,dimensions,measurements,metrics] [--ref-format '[{obj}].[{field}]']

Endpoints (developer.salesforce.com/docs/data/semantic-layer): POST /ssot/semantic/models,
.../models/{name}/data-objects, /relationships, /calculated-dimensions, /calculated-measurements.
The metric endpoint and the relationship body are not in the public examples, so they are
Assumptions: the script tries the likely shape and logs the server's answer.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
SPEC = ROOT / "semantic" / "one_buyer_revenue.yaml"
LOG = ROOT / ".trustgate" / "semantic"
API = "v65.0"
TOKEN_RE = re.compile(r"00D\w{12,15}![\w.\-]+")


# ---------------------------------------------------------------- org access
def sf_json(*args: str) -> dict:
    out = subprocess.run(["sf", *args, "--json"], capture_output=True, text=True)
    try:
        return json.loads(out.stdout)
    except json.JSONDecodeError:
        return {}


def find_token(x) -> str:
    if isinstance(x, dict):
        x = list(x.values())
    if isinstance(x, list):
        for v in x:
            t = find_token(v)
            if t:
                return t
    elif isinstance(x, str) and TOKEN_RE.fullmatch(x):
        return x
    return ""


class Org:
    def __init__(self, alias: str):
        d = sf_json("org", "display", "--target-org", alias)
        if d.get("status") != 0:
            sys.exit(f"No org '{alias}'. Run: sf org login web --alias {alias}")
        self.url = d["result"]["instanceUrl"].rstrip("/")
        self.token = find_token(sf_json("org", "auth", "show-access-token", "--target-org", alias)) or find_token(d)
        if not self.token:
            sys.exit("Couldn't read an access token (sf org auth show-access-token).")
        LOG.mkdir(parents=True, exist_ok=True)
        self.n = 0

    def call(self, method: str, path: str, body=None, tag: str = "") -> tuple[int, dict | list | str]:
        url = path if path.startswith("http") else f"{self.url}/services/data/{API}{path}"
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Authorization": f"Bearer {self.token}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                code, raw = r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            code, raw = e.code, e.read().decode()
        try:
            out = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            out = raw
        self.n += 1
        if tag:
            (LOG / f"{self.n:02d}_{tag}.json").write_text(json.dumps(
                {"method": method, "path": path, "status": code, "request": body, "response": out}, indent=2))
        return code, out

    def sql(self, sql: str) -> tuple[list[str], list]:
        """Data 360 SQL. Returns (column names, rows) or ([], []) if the object/field is unknown."""
        for path in ("/ssot/query-sql", "/ssot/queryv2"):
            code, out = self.call("POST", path, {"sql": sql})
            if code == 404 and path == "/ssot/query-sql":
                continue
            if code >= 300 or not isinstance(out, dict):
                return [], []
            meta = out.get("metadata") or {}
            if isinstance(meta, list):  # query-sql shape: [{"name": ...}]
                cols = [m.get("name") for m in meta]
            else:
                cols = sorted(meta, key=lambda k: meta[k].get("placeInOrder", 0))
            return cols, out.get("data") or []
        return [], []


# ---------------------------------------------------------------- probe
def probe(org: Org, spec: dict) -> dict:
    """Pick the DMO and field names that exist in this org."""
    found = {}
    for key, obj in spec["objects"].items():
        for dmo in obj["dmo"]:
            cols, _ = org.sql(f"SELECT * FROM {dmo} LIMIT 1")
            if cols:
                break
        else:
            print(f"  ✗ {key}: none of {obj['dmo']} answered SQL. Is its data stream mapped?")
            continue
        _, cnt = org.sql(f"SELECT COUNT(*) FROM {dmo}")
        rows = cnt[0][0] if cnt and isinstance(cnt[0], list) else (cnt[0] if cnt else "?")
        lower = {c.lower(): c for c in cols}
        fields, missing = {}, []
        for f, cands in obj["fields"].items():
            hit = next((lower[c.lower()] for c in cands if c.lower() in lower), None)
            if hit:
                fields[f] = hit
            else:
                missing.append(f)
        found[key] = {"dmo": dmo, "fields": fields, "all_columns": cols, "rows": rows}
        print(f"  ✓ {key}: {dmo} rows={rows} fields={len(fields)}/{len(obj['fields'])}"
              + (f" MISSING {missing} (columns: {', '.join(c for c in cols if not c.startswith('KQ_'))[:400]})" if missing else ""))
    (LOG / "probe.json").write_text(json.dumps(found, indent=2))
    return found


# ---------------------------------------------------------------- build
MEASURE_HINT = ("amount", "probability", "cost")


def data_object(key: str, obj: dict, hit: dict) -> dict:
    dims, meas = [], []
    for f, col in hit["fields"].items():
        lbl = f.replace("_", " ").capitalize()
        if any(h in f for h in MEASURE_HINT):
            meas.append({"dataObjectFieldName": col, "label": lbl, "aggregationType": "Sum",
                         "dataType": "Currency" if "amount" in f or "cost" in f else "Number",
                         "decimalPlace": 0, "directionality": "Up", "displayCategory": "Continuous",
                         "isVisible": True, "shouldTreatNullsAsZeros": True, "sortOrder": "None"})
        else:
            dt = "Date" if f == "close_date" else "DateTime" if f == "created" else \
                 "Boolean" if f.startswith("is_") else "Text"
            dims.append({"dataObjectFieldName": col, "label": lbl, "dataType": dt,
                         "displayCategory": "Discrete", "isVisible": True})
    return {"apiName": key, "label": obj["label"], "dataObjectName": hit["dmo"], "dataObjectType": "DMO",
            "description": obj["label"], "shouldIncludeAllFields": False,
            "semanticDimensions": dims, "semanticMeasurements": meas}


def semantic_names(model: dict) -> dict:
    """Map (DMO, DMO field) -> (semantic object apiName, semantic field apiName) from a GET of the model."""
    out = {}
    for o in model.get("semanticDataObjects", []):
        for f in o.get("semanticDimensions", []) + o.get("semanticMeasurements", []):
            out[(o.get("dataObjectName"), f.get("dataObjectFieldName"))] = (o.get("apiName"), f.get("apiName"))
    return out


def ref(token: str, found: dict, names: dict, fmt: str) -> str:
    key, f = token.split(".")
    dmo, col = found[key]["dmo"], found[key]["fields"][f]
    obj, field = names.get((dmo, col), (key, col))
    return fmt.format(obj=obj, field=field)


def expr(text: str, found: dict, names: dict, fmt: str) -> str:
    return re.sub(r"\{(\w+\.\w+)\}", lambda m: ref(m.group(1), found, names, fmt), text)


def report(code, out, what: str) -> bool:
    ok = code < 300
    msg = "" if ok else (json.dumps(out)[:600])
    print(f"  {'✓' if ok else '✗'} {what} ({code}) {msg}")
    return ok


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--org", default="trustgate")
    p.add_argument("--probe-only", action="store_true")
    p.add_argument("--recreate", action="store_true", help="delete the model first if it exists")
    p.add_argument("--steps", default="model,relationships,dimensions,measurements,metrics")
    p.add_argument("--ref-format", default="[{obj}].[{field}]",
                   help="how an expression names a field; {obj} and {field} are semantic API names")
    a = p.parse_args()
    spec = yaml.safe_load(SPEC.read_text())
    m = spec["model"]
    org = Org(a.org)
    base = f"/ssot/semantic/models/{m['apiName']}"
    steps = set(a.steps.split(","))

    print("Probing Data 360 objects…")
    found = probe(org, spec)
    if a.probe_only:
        return

    if a.recreate:
        report(*org.call("DELETE", base, tag="delete_model"), "delete existing model")

    if "model" in steps:
        code, _ = org.call("GET", base)
        if code == 200:
            print("  • model exists; adding to it (use --recreate to start over)")
        else:
            body = {"apiName": m["apiName"], "label": m["label"], "description": m["description"],
                    "categories": [m["category"]], "dataspace": m["dataspace"],
                    "semanticDataObjects": [data_object(k, spec["objects"][k], found[k]) for k in found],
                    "semanticRelationships": [], "semanticCalculatedMeasurements": [],
                    "semanticCalculatedDimensions": [], "semanticLogicalTables": []}
            if not report(*org.call("POST", "/ssot/semantic/models", body, tag="create_model"), "create model"):
                sys.exit("Model create failed; read the newest file in .trustgate/semantic/.")

    code, model = org.call("GET", base, tag="get_model")
    names = semantic_names(model if isinstance(model, dict) else {})

    if "relationships" in steps:
        for r in spec["relationships"]:
            (lk, lf), (rk, rf) = r["left"].split("."), r["right"].split(".")
            if lk not in found or rk not in found:
                print(f"  - skip {r['label']}: object not in org"); continue
            lo, lfa = names.get((found[lk]["dmo"], found[lk]["fields"].get(lf)), (lk, lf))
            ro, rfa = names.get((found[rk]["dmo"], found[rk]["fields"].get(rf)), (rk, rf))
            body = {"apiName": re.sub(r"\W", "_", f"{lk}_{rk}_{lf}"), "label": r["label"],
                    "leftSemanticDefinitionApiName": lo, "rightSemanticDefinitionApiName": ro,
                    "joinType": "Left", "cardinality": "ManyToOne",
                    "criteria": [{"leftSemanticFieldApiName": lfa, "rightSemanticFieldApiName": rfa,
                                  "operator": "Equal", "joinOperator": "Equal"}]}
            report(*org.call("POST", f"{base}/relationships", body, tag=f"rel_{body['apiName']}"), r["label"])

    if "dimensions" in steps:
        for d in spec["calculated_dimensions"]:
            body = {"apiName": d["apiName"], "label": d["label"], "description": d["description"],
                    "dataType": d["dataType"], "expression": expr(d["expression"], found, names, a.ref_format),
                    "displayCategory": "Discrete", "isVisible": True, "sortOrder": "None"}
            report(*org.call("POST", f"{base}/calculated-dimensions", body, tag=f"dim_{d['apiName']}"), d["label"])

    if "measurements" in steps:
        for c in spec["calculated_measurements"]:
            body = {"apiName": c["apiName"], "label": c["label"], "description": c["description"],
                    "dataType": c["dataType"], "aggregationType": c["aggregationType"],
                    "expression": expr(c["expression"], found, names, a.ref_format),
                    "decimalPlace": 2 if c["dataType"] == "Percentage" else 0,
                    "directionality": c["directionality"], "displayCategory": "Continuous",
                    "isVisible": True, "shouldTreatNullsAsZeros": True, "sortOrder": "None"}
            report(*org.call("POST", f"{base}/calculated-measurements", body, tag=f"calc_{c['apiName']}"), c["label"])

    if "metrics" in steps:
        for mt in spec["metrics"]:
            tk, tf = mt["time"].split(".")
            to, tfa = names.get((found[tk]["dmo"], found[tk]["fields"][tf]), (tk, tf))
            body = {"apiName": mt["apiName"], "label": mt["label"], "measurementApiName": mt["measurement"],
                    "timeDimensionApiName": tfa, "timeDimensionObjectApiName": to,
                    "allowedTimeGrains": ["Month", "Quarter", "Year"],
                    "adjustableFiltersApiNames": mt.get("filters_by", []), "filters": [], "filterLogic": ""}
            report(*org.call("POST", f"{base}/metrics", body, tag=f"metric_{mt['apiName']}"), f"metric {mt['label']}")

    code, model = org.call("GET", base, tag="final_model")
    if isinstance(model, dict):
        print(f"Done. Model {m['apiName']}: {len(model.get('semanticDataObjects', []))} objects, "
              f"{len(model.get('semanticRelationships', []))} relationships, "
              f"{len(model.get('semanticCalculatedDimensions', []))} calc dimensions, "
              f"{len(model.get('semanticCalculatedMeasurements', []))} calc measurements, "
              f"{len(model.get('semanticMetrics', []) or [])} metrics.")
    print("Open: Data Cloud > Semantic Layer > Models > S&P One Buyer Revenue")


if __name__ == "__main__":
    main()
