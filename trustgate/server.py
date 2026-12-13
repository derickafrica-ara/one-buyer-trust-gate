"""One process for the demo: the external boundary services, the validated path, and the console.

    uvicorn trustgate.server:app --port 8000

ROLE=boundary  -> serve only the MDM + Snowflake boundary (run it as a separate service)
ROLE=all       -> everything (default; BOUNDARY_URL points back at this process)
"""
from __future__ import annotations

import os
from dataclasses import fields
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from boundary.services import router as boundary_router

from . import agent, context, evals, identity, synth

ROOT = Path(__file__).resolve().parent.parent
app = FastAPI(title="one-buyer-trust-gate", version="1.0.0",
              description="Cross-division buyer recognition with Data 360 + Agentforce, validated.")
app.include_router(boundary_router, tags=["external boundary"])


@app.get("/healthz")
def healthz():
    return {"ok": True}


if os.environ.get("ROLE", "all") == "all":

    @app.get("/", include_in_schema=False)
    def console():
        return FileResponse(ROOT / "console" / "index.html")

    class RunRequest(BaseModel):
        scenario: dict = {}
        message: str | None = None
        responder: str | None = None

    @app.post("/api/run")
    def run(req: RunRequest):
        allowed = {f.name for f in fields(context.Scenario)}
        bad = set(req.scenario) - allowed
        if bad:
            raise HTTPException(422, f"unknown scenario fields: {sorted(bad)}")
        sc = context.Scenario(**req.scenario)
        if sc.ruleset not in identity.RULESETS:
            raise HTTPException(422, "unknown ruleset")
        trace = context.build(sc)
        msg = req.message or "Hi, I'm looking at oil price benchmarks for our credit risk team."
        trace["turn"] = dict(visitor=msg, **agent.reply(trace["grounding_payload"], msg, sc.site, req.responder))
        return trace

    @app.get("/api/scorecard")
    def scorecard():
        base = synth.contacts()
        coll = synth.contacts_with_collision()
        return dict(
            pairwise=[identity.score(base, r) for r in identity.RULESETS],
            profiles=[identity.cluster_report(base, r) for r in identity.RULESETS],
            profiles_with_collision=[identity.cluster_report(coll, r) for r in identity.RULESETS],
            records=len(base), people=600)

    @app.post("/api/evals")
    def run_evals(responder: str = "offline"):
        return evals.run_all(responder)

    from fastapi import Depends
    from boundary import auth as _auth

    class ContextRequest(BaseModel):
        subject_email: str
        site: str = "ENERGY"

    @app.post("/context/v1/buyer", tags=["external boundary"])
    def buyer_context(req: ContextRequest, _=Depends(_auth.require("context.read"))):
        """Stand-in for the Data 360 data graph read, for orgs without Data 360 configured.

        Returns the UNPROJECTED record plus identity signals. The Apex action projects and
        gates it, exactly as it would a real data graph response. Never call this from a model.
        """
        tr = context.build(context.Scenario(subject_email=req.subject_email, site=req.site))
        res = next((s for s in tr["steps"] if s["step"] == "Resolve identity"), None)
        # hops: the two external calls behind this record (MDM, Snowflake), for the rep's view in
        # Salesforce. Timing and match metadata only; the Apex gate ignores this key.
        keep = ("step", "owner", "external_boundary", "ms", "response", "rows", "statement", "error", "fallback")
        hops = [{k: s[k] for k in keep if k in s} for s in tr["steps"] if s.get("external_boundary")]
        return dict(found=res is not None,
                    record=tr.get("full_record_held_by_data360"),
                    match_confidence=res["match_confidence"] if res else None,
                    profile_age_minutes=45 if res else None,
                    hops=hops)

    @app.get("/api/claude-available")
    def claude_available():
        return {"available": bool(os.environ.get("ANTHROPIC_API_KEY")), "model": agent.MODEL}
