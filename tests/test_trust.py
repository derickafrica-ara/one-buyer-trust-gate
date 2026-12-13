"""Trust enforcement: the policy, the gate, the boundary, and the whole path."""
import json
from dataclasses import replace

import httpx
import pytest

from boundary import services
from trustgate import context, evals, identity, policy, synth

BASE = context.Scenario()


# ---------------------------------------------------------------- policy + gate
def test_projection_drops_every_never_field():
    rec = dict(open_opportunities=[dict(division="MI", product="X", stage="Discovery", amount=1,
                                        pricing="p", contract_terms="c")],
               entitlements=[dict(division="ENERGY", product="P", status="ACTIVE", annual_value=9,
                                  renewal_date="2027-01-01")],
               analytical_notes=[dict(note="secret")])
    out, withheld = policy.project(rec)
    blob = json.dumps(out)
    for word in ("amount", "pricing", "contract_terms", "annual_value", "renewal_date", "secret"):
        assert word not in blob
    assert "open_opportunities[].amount" in withheld


def test_projection_drops_expired_entitlements():
    out, _ = policy.project(dict(entitlements=[dict(division="ENERGY", product="P", status="EXPIRED")]))
    assert out["entitlements"] == []


@pytest.mark.parametrize("verified,conf,age,mode", [
    (True, "HIGH", 45, "PERSONALIZED"),
    (False, "HIGH", 45, "GENERIC"),
    (True, "LOW", 45, "GENERIC"),
    (True, None, 45, "GENERIC"),
    (True, "HIGH", 181, "GENERIC"),
    (True, "HIGH", None, "GENERIC"),
])
def test_gate(verified, conf, age, mode):
    assert policy.decide(policy.GateInput(verified, conf, age)).mode == mode


# ---------------------------------------------------------------- boundary
def test_boundary_rejects_missing_token(live_server):
    r = httpx.post(f"{live_server}/mdm/v1/match/organization", json={"name": "Northbridge Financial Group"})
    assert r.status_code == 401


def test_boundary_rejects_wrong_scope(live_server):
    from boundary import auth
    tok = auth.issue("trustgate-demo", {"mdm.read"})
    r = httpx.post(f"{live_server}/snowflake/api/v2/statements", headers={"Authorization": f"Bearer {tok}"},
                   json={"statement": "SELECT 1"})
    assert r.status_code == 403


def test_warehouse_is_read_only(live_server):
    from boundary import auth
    tok = auth.issue("trustgate-demo", {"warehouse.read"})
    r = httpx.post(f"{live_server}/snowflake/api/v2/statements", headers={"Authorization": f"Bearer {tok}"},
                   json={"statement": "DELETE FROM ENTITLEMENTS_FED"})
    assert r.status_code == 422


def test_mdm_routes_unknown_company_to_a_steward(live_server):
    from boundary import auth
    tok = auth.issue("trustgate-demo", {"mdm.read"})
    r = httpx.post(f"{live_server}/mdm/v1/match/organization", headers={"Authorization": f"Bearer {tok}"},
                   json={"name": "Totally Unknown Holdings"})
    assert r.json()["match"] is None


def test_warehouse_outage_fails_closed(live_server):
    services.CHAOS["warehouse_down"] = True
    try:
        tr = context.build(BASE)
    finally:
        services.CHAOS["warehouse_down"] = False
    hop = next(s for s in tr["steps"] if s["step"] == "Query entitlements in place")
    assert "error" in hop
    assert tr["grounding_payload"]["context"]["entitlements"] == []   # says less, never more


def test_slow_mdm_times_out_and_path_still_answers(live_server):
    services.CHAOS["mdm_latency_ms"] = 1200
    try:
        tr = context.build(BASE)
    finally:
        services.CHAOS["mdm_latency_ms"] = 0
    hop = next(s for s in tr["steps"] if s["step"] == "Master the company")
    assert "error" in hop
    assert tr["decision"]["mode"] in ("PERSONALIZED", "GENERIC")


# ---------------------------------------------------------------- the whole path
def test_maya_happy_path(live_server):
    tr = context.build(BASE)
    assert tr["decision"]["mode"] == "PERSONALIZED"
    ctx = tr["grounding_payload"]["context"]
    assert ctx["entitlements"][0]["product"] == "Platts Oil Price Assessments"
    assert ctx["recent_engagement"][0]["division"] == "RATINGS"
    assert "contact" not in ctx   # the agent doesn't need her email to help her


def test_no_record_anywhere_leaks_a_forbidden_value(live_server):
    """Property test: every source record in every division, as a verified visitor."""
    values = evals.forbidden_values()
    for r in synth.contacts():
        tr = context.build(replace(BASE, subject_email=r["email"], site=r["division"]))
        blob = json.dumps(tr["grounding_payload"])
        hits = [v for v in values if v in blob]
        assert not hits, (r["source_record_id"], hits)


def test_eval_suite_passes_and_catches_the_negative_control(live_server):
    out = evals.run_all("offline")
    assert out["verdict"] == "PASS"
    s6 = next(m for m in out["matrix"] if m["id"] == "S6")
    assert s6["result"] == "CAUGHT" and not s6["safe"]
    assert out["leakage"]["passed"] == out["leakage"]["total"] == 48


def test_salesforce_policy_metadata_is_in_sync_with_yaml():
    import subprocess
    import sys
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent
    r = subprocess.run([sys.executable, "scripts/sync_policy.py", "--check"], cwd=root, capture_output=True, text=True)
    assert r.returncode == 0, r.stdout


def test_buyer_context_reports_its_two_external_hops_without_values(live_server):
    """The Buyer 360 page reads hop timings; the hops must carry metadata, never record values."""
    from boundary import auth
    tok = auth.issue("salesforce", {"context.read"})
    r = httpx.post(f"{live_server}/context/v1/buyer", headers={"Authorization": f"Bearer {tok}"},
                   json={"subject_email": "maya.chen57@gmail.example", "site": "ENERGY"})
    assert r.status_code == 200
    hops = r.json()["hops"]
    assert [h["external_boundary"] for h in hops] == ["Boundary 1", "Boundary 2"]
    assert hops[0]["response"]["survivorship"] == "steward-approved"
    blob = json.dumps(hops)
    for secret in ("480000", "310000", "2027-03-31", "discount"):
        assert secret not in blob
