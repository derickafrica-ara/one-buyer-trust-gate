"""The same trust gate, exposed to Claude (or any MCP client) as one tool.

One gate, any model: Agentforce calls BuyerContextAction; Claude calls this tool. Both get
the same projected payload from the same policy, so switching models cannot widen what a
model sees.

Identity is NEVER a tool argument. A model can be talked into passing any email it likes,
so the verified identity comes from the host session (here: TRUSTGATE_VERIFIED_EMAIL, set by
the host app after login). The model can only ask "who is the verified visitor?".

Run (stdio):   python claude_mcp/trustgate_mcp.py
Claude Code:   claude mcp add trustgate -- python claude_mcp/trustgate_mcp.py
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from mcp.server import MCPServer  # noqa: E402  (mcp >= 2)

from trustgate import context  # noqa: E402

server = MCPServer(
    name="trustgate",
    instructions="Call get_buyer_context once at the start of a conversation. If mode is GENERIC, "
                 "treat the visitor as new. Never state prices, amounts, contract terms or rating outcomes.",
)


@server.tool()
def get_buyer_context(site: str = "ENERGY") -> str:
    """Policy-safe context about the verified visitor across S&P Global divisions, or GENERIC.

    Args:
        site: Division site of this conversation: RATINGS, MI, ENERGY or INDICES.
    """
    if site not in ("RATINGS", "MI", "ENERGY", "INDICES"):
        return json.dumps({"error": "unknown site"})
    email = os.environ.get("TRUSTGATE_VERIFIED_EMAIL") or None
    trace = context.build(context.Scenario(subject_email=email, site=site))
    return json.dumps({"mode": trace["grounding_payload"]["mode"],
                       "buyer_context": trace["grounding_payload"]["context"],
                       "reasons": trace["decision"]["reasons"]})


if __name__ == "__main__":
    server.run()
