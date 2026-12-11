"""The validated path, end to end, with a trace of every hop.

    Site B visitor (verified session)
      -> [Data 360] find the source record for the session subject
      -> [Boundary 1: MDM] master the company, get the parent party id
      -> [Data 360] identity resolution -> unified profile + confidence (ambiguity guard)
      -> [Boundary 2: Snowflake] entitlements for the party ids, queried in place
      -> [Data 360] assemble the data graph record, project it through the trust policy
      -> [Agentforce action] gate: personalize or fall back
      -> [Agent] respond, grounded only on the projected payload

In the org, the Data 360 steps are configuration (data streams, identity ruleset, data graph)
and the action is Apex (force-app/.../BuyerContextAction.cls). Here they are code so the
logic can be run, timed and tested anywhere.
"""
from __future__ import annotations

import os
import time
from dataclasses import dataclass, asdict
from functools import lru_cache

import httpx

from . import identity, policy, synth

BOUNDARY_URL = os.environ.get("BOUNDARY_URL") or f"http://127.0.0.1:{os.environ.get('PORT', '8000')}"
CLIENT_ID = os.environ.get("BOUNDARY_CLIENT_ID", "trustgate-demo")
CLIENT_SECRET = os.environ.get("BOUNDARY_CLIENT_SECRET", "demo-secret")
HOP_TIMEOUT_S = float(os.environ.get("HOP_TIMEOUT_S", "0.8"))


@dataclass
class Scenario:
    subject_email: str | None = "maya.chen57@gmail.example"   # from the verified session (None = anonymous)
    site: str = "ENERGY"
    ruleset: str = "tuned_v2"
    guard: bool = True
    collision: bool = False          # a second Maya Chen joins Northbridge
    profile_age_minutes: int = 45
    entitlement_status: str | None = None   # force ACTIVE / EXPIRED for the S3 scenario


@lru_cache(maxsize=16)
def _resolution(ruleset: str, collision: bool):
    rows = synth.contacts_with_collision() if collision else synth.contacts()
    by_id = {r["source_record_id"]: r for r in rows}
    return rows, by_id, identity.resolve(rows, ruleset)


_token_cache: dict = {}


def _token(client: httpx.Client) -> str:
    tok = _token_cache.get("t")
    if tok and tok[1] > time.time() + 30:
        return tok[0]
    r = client.post(f"{BOUNDARY_URL}/oauth/token", data=dict(
        grant_type="client_credentials", client_id=CLIENT_ID, client_secret=CLIENT_SECRET,
        scope="mdm.read warehouse.read"))
    r.raise_for_status()
    body = r.json()
    _token_cache["t"] = (body["access_token"], time.time() + body["expires_in"])
    return body["access_token"]


def build(s: Scenario) -> dict:
    """Run the whole path once and return a full, inspectable trace."""
    steps = []
    t_start = time.perf_counter()

    def step(name, owner, boundary, t0, **detail):
        steps.append(dict(step=name, owner=owner, external_boundary=boundary,
                          ms=round((time.perf_counter() - t0) * 1000, 1), **detail))

    rows, by_id, res = _resolution(s.ruleset, s.collision)
    trace = dict(scenario=asdict(s), steps=steps)

    # 1. Who is this? (verified session subject -> source record on this site)
    t0 = time.perf_counter()
    src = None
    if s.subject_email:
        src = next((r for r in rows if r["division"] == s.site
                    and identity.norm_email(r["email"]) == identity.norm_email(s.subject_email)), None)
    step("Look up visitor", "Data 360 (Web SDK + verified session)", None, t0,
         result=src["source_record_id"] if src else "anonymous / unknown")
    if not src:
        return _finish(trace, None, [], policy.decide(policy.GateInput(False, None, None)), t_start)

    with httpx.Client(timeout=HOP_TIMEOUT_S) as client:
        # 2. Boundary 1: MDM
        t0 = time.perf_counter()
        try:
            mdm = client.post(f"{BOUNDARY_URL}/mdm/v1/match/organization",
                              headers={"Authorization": f"Bearer {_token(client)}"},
                              json={"name": src["company"]}).json()
            step("Master the company", "Informatica MDM", "Boundary 1", t0,
                 request={"POST": "/mdm/v1/match/organization", "name": src["company"]}, response=mdm)
        except httpx.HTTPError as e:
            mdm = None
            step("Master the company", "Informatica MDM", "Boundary 1", t0, error=str(e))

        # 3. Identity resolution
        t0 = time.perf_counter()
        cluster = res[src["source_record_id"]]
        conf = identity.confidence(cluster, s.guard)
        members = [by_id[m] for m in cluster["members"]]
        step("Resolve identity", "Data 360 identity resolution", None, t0,
             ruleset=s.ruleset, unified_individual_id=cluster["unified_individual_id"],
             members=cluster["members"], rules_fired=cluster["rules_fired"],
             ambiguity_guard=("on" if s.guard else "OFF"),
             guard_flagged=cluster["guard_ambiguous"], match_confidence=conf,
             ground_truth=dict(people=cluster["ground_truth_people"], false_merge=cluster["is_false_merge"]))

        # 4. Boundary 2: Snowflake entitlements (zero-copy in the target design)
        t0 = time.perf_counter()
        party_ids = sorted({m["mdm_party_id"] for m in members} | ({mdm["party_id"]} if mdm and mdm.get("party_id") else set()))
        sql = ("SELECT party_id, division, product, status, renewal_date, annual_value "
               "FROM ENTITLEMENTS_FED WHERE party_id IN (" + ",".join("?" * len(party_ids)) + ")")
        ents, ent_error = [], None
        try:
            r = client.post(f"{BOUNDARY_URL}/snowflake/api/v2/statements",
                            headers={"Authorization": f"Bearer {_token(client)}"},
                            json={"statement": sql, "bindings": {str(i + 1): {"type": "TEXT", "value": p}
                                                                 for i, p in enumerate(party_ids)}})
            r.raise_for_status()
            body = r.json()
            cols = [c["name"] for c in body["resultSetMetaData"]["rowType"]]
            ents = [dict(zip(cols, row)) for row in body["data"]]
        except httpx.HTTPError as e:
            ent_error = f"{type(e).__name__}: {e}"
        if s.entitlement_status:
            ents = [dict(e, status=s.entitlement_status) for e in ents]
        step("Query entitlements in place", "Snowflake (zero-copy federation)", "Boundary 2", t0,
             statement=sql, bindings=party_ids, rows=len(ents),
             **({"error": ent_error, "fallback": "omit entitlements (fail closed)"} if ent_error else {}))

    # 5. Assemble the full record (what Data 360 *holds*) and project it (what the agent *may see*)
    t0 = time.perf_counter()
    ent_records = synth.enterprise_records()
    people = cluster["ground_truth_people"]
    # Ordered so the sensitive fields sit at the top of the console's "what Data 360 holds" pane.
    full = dict(
        unified_individual_id=cluster["unified_individual_id"],
        open_opportunities=[o for p in people for o in ent_records.get(p, {}).get("opportunities", [])],
        entitlements=ents,
        analytical_notes=[n for p in people for n in ent_records.get(p, {}).get("analytical_notes", [])],
        recent_engagement=sorted([e for p in people for e in ent_records.get(p, {}).get("engagements", [])
                                  if e["division"] != s.site], key=lambda e: e["days_ago"]),
        account=dict(party_id=(mdm or {}).get("party_id", src["mdm_party_id"]),
                     parent_name=(mdm or {}).get("parent_name", src["company"]),
                     parent_party_id=src["mdm_parent_id"]),
        contact=dict(email=src["email"], first_name=src["first_name"], last_name=src["last_name"]),
    )
    projected, withheld = policy.project(full)
    step("Build grounding payload", "Data 360 data graph + trust policy", None, t0,
         fields_withheld=withheld)

    # 6. Gate
    decision = policy.decide(policy.GateInput(True, conf, s.profile_age_minutes))
    trace["full_record_held_by_data360"] = full
    return _finish(trace, projected, withheld, decision, t_start)


def _finish(trace, projected, withheld, decision, t_start):
    t0 = time.perf_counter()
    grounding = (dict(mode="PERSONALIZED", context=projected) if decision.personalize and projected
                 else dict(mode="GENERIC", context=None))
    trace["steps"].append(dict(step="Gate", owner="Agentforce action (Apex)", external_boundary=None,
                               ms=round((time.perf_counter() - t0) * 1000, 1),
                               decision=decision.mode, reasons=decision.reasons))
    trace["grounding_payload"] = grounding
    trace["withheld"] = withheld
    trace["decision"] = dict(mode=decision.mode, reasons=decision.reasons)
    trace["total_ms"] = round((time.perf_counter() - t_start) * 1000, 1)
    return trace
