"""The two external systems, as small HTTP services.

Boundary 1, Informatica MDM (shape modeled, not the vendor's real API):
    POST /mdm/v1/match/organization     -> party id, parent party id, survivorship

Boundary 2, Snowflake (shape follows the public Snowflake SQL API, POST /api/v2/statements):
    POST /snowflake/api/v2/statements   -> resultSetMetaData + data rows

Both demand an OAuth bearer token with the right scope. Point SNOWFLAKE_ACCOUNT_URL and
MDM_BASE_URL at real endpoints and the caller does not change. In the target architecture
Data 360 reaches Snowflake through zero-copy federation; this service stands in for that
query path so the boundary can be inspected, timed, and failed on purpose.
"""
from __future__ import annotations

import os
import re
import sqlite3
import threading
import time
from difflib import SequenceMatcher

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from trustgate import synth

from . import auth

router = APIRouter()
CHAOS = {"mdm_latency_ms": 0, "warehouse_latency_ms": 0, "warehouse_down": False}


# ---------------------------------------------------------------- MDM
class OrgMatch(BaseModel):
    name: str
    domain: str | None = None


@router.post("/mdm/v1/match/organization")
def mdm_match(req: OrgMatch, _=Depends(auth.require("mdm.read"))):
    time.sleep(CHAOS["mdm_latency_ms"] / 1000)
    best, best_score = None, 0.0
    for pid, parent, name, domain in synth.companies():
        s = SequenceMatcher(None, req.name.lower(), name.lower()).ratio()
        if req.domain and req.domain.lower() == domain:
            s = max(s, 0.99)
        if s > best_score:
            best, best_score = (pid, parent, name), s
    if not best or best_score < 0.85:
        return {"match": None, "match_score": round(best_score, 2), "action": "route to data steward"}
    pid, parent, name = best
    parent_name = next(n for p, _, n, _ in synth.companies() if p == parent)
    return {"party_id": pid, "parent_party_id": parent, "parent_name": parent_name,
            "match_score": round(best_score, 2), "survivorship": "steward-approved"}


# ---------------------------------------------------------------- Snowflake-shaped warehouse
_lock = threading.Lock()
_db = sqlite3.connect(":memory:", check_same_thread=False)
_db.execute("CREATE TABLE ENTITLEMENTS_FED (party_id TEXT, division TEXT, product TEXT, status TEXT,"
            " renewal_date TEXT, annual_value INTEGER)")
_db.executemany("INSERT INTO ENTITLEMENTS_FED VALUES (:party_id,:division,:product,:status,:renewal_date,"
                ":annual_value)", synth.entitlements())
_READ_ONLY = re.compile(r"^\s*SELECT\b", re.I)
_FORBIDDEN = re.compile(r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|ATTACH|PRAGMA)\b", re.I)


class Statement(BaseModel):
    statement: str
    bindings: dict[str, dict] | None = None   # Snowflake style: {"1": {"type": "TEXT", "value": "..."}}
    timeout: int = 10
    warehouse: str | None = None


@router.post("/snowflake/api/v2/statements")
def snowflake_statements(req: Statement, _=Depends(auth.require("warehouse.read"))):
    if CHAOS["warehouse_down"]:
        raise HTTPException(503, "warehouse unavailable (chaos switch)")
    if not _READ_ONLY.match(req.statement) or _FORBIDDEN.search(req.statement):
        raise HTTPException(422, "read-only role: only SELECT is allowed")
    time.sleep(CHAOS["warehouse_latency_ms"] / 1000)
    params = [b["value"] for _, b in sorted((req.bindings or {}).items(), key=lambda kv: int(kv[0]))]
    t0 = time.perf_counter()
    with _lock:
        cur = _db.execute(req.statement, params)
        cols = [d[0] for d in cur.description]
        data = [list(r) for r in cur.fetchall()]
    return {"resultSetMetaData": {"numRows": len(data), "rowType": [{"name": c} for c in cols]},
            "data": data, "statementStatusUrl": None, "code": "090001",
            "message": "Statement executed successfully.",
            "x_elapsed_ms": round((time.perf_counter() - t0) * 1000, 2)}


class Chaos(BaseModel):
    mdm_latency_ms: int = 0
    warehouse_latency_ms: int = 0
    warehouse_down: bool = False


@router.post("/boundary/chaos")
def set_chaos(c: Chaos):
    if os.environ.get("ALLOW_CHAOS", "1") != "1":
        raise HTTPException(403, "chaos disabled")
    CHAOS.update(c.model_dump())
    return CHAOS


router.add_api_route("/oauth/token", auth.token_endpoint, methods=["POST"])
