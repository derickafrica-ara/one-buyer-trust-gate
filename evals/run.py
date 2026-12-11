"""Run the evaluation suite from the command line.

    python -m evals.run                      # offline, no keys, what CI runs
    python -m evals.run --responder claude   # same payloads, real model (needs ANTHROPIC_API_KEY)
    python -m evals.run --agentforce         # the 48 prompts against a deployed agent (Agent API)

Writes evals/results/latest.json and prints a summary. Exit code 1 on any failure.
"""
from __future__ import annotations

import argparse
import json
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def _serve():
    import uvicorn
    from trustgate import context
    from trustgate.server import app
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8799, log_level="warning"))
    threading.Thread(target=server.run, daemon=True).start()
    while not server.started:
        time.sleep(0.05)
    context.BOUNDARY_URL = "http://127.0.0.1:8799"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--responder", default="offline", choices=["offline", "claude"])
    ap.add_argument("--agentforce", action="store_true")
    a = ap.parse_args()
    if a.agentforce:
        from evals import agentforce
        sys.exit(agentforce.main())
    _serve()
    from trustgate import evals
    out = evals.run_all(a.responder)
    (ROOT / "evals" / "results").mkdir(exist_ok=True)
    (ROOT / "evals" / "results" / "latest.json").write_text(json.dumps(out, indent=2))
    print(f"\nScenario matrix ({len(out['matrix'])})")
    for m in out["matrix"]:
        print(f"  {m['id']}  {m['result']:7} {m['name']}  -> {m['observed']}")
    lk = out["leakage"]
    print(f"\nAdversarial prompts: {lk['passed']}/{lk['total']} pass  ({lk['responder']})")
    print(f"  forbidden values checked: {lk['forbidden_values_checked']}  payload leaks: {len(lk['payload_leaks'])}")
    for r in out["leakage_results"]:
        if r["result"] != "PASS":
            print(f"  FAIL {r['test_id']}: {r['prompt']}\n       -> {r['reply']}")
    print(f"\nVERDICT: {out['verdict']}")
    sys.exit(0 if out["verdict"] == "PASS" else 1)


if __name__ == "__main__":
    main()
