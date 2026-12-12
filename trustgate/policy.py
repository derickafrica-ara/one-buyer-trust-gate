"""Load the trust policy, project a buyer record through it, and run the personalization gate."""
from __future__ import annotations

import copy
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import yaml

POLICY_PATH = Path(__file__).resolve().parent.parent / "policy" / "trust_policy.yaml"


@lru_cache(maxsize=1)
def load() -> dict:
    return yaml.safe_load(POLICY_PATH.read_text())


# ---------------------------------------------------------------------------
# Projection: allowlist the record before any model sees it
# ---------------------------------------------------------------------------
def _allowed_tree(paths: list[str]) -> dict:
    """['a.b', 'c[].d'] -> {'a': {'b': True}, 'c[]': {'d': True}}"""
    tree: dict = {}
    for p in paths:
        node = tree
        parts = p.split(".")
        for part in parts[:-1]:
            node = node.setdefault(part, {})
        node[parts[-1]] = True
    return tree


def _project(value, tree, withheld: list[str], prefix: str):
    if tree is True:
        return value
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            key_list = k + "[]"
            if key_list in tree and isinstance(v, list):
                out[k] = [_project(item, tree[key_list], withheld, f"{prefix}{k}[].") for item in v]
            elif k in tree:
                out[k] = _project(v, tree[k], withheld, f"{prefix}{k}.")
            else:
                path = f"{prefix}{k}" + ("[]" if isinstance(v, list) else "")
                if path not in withheld:
                    withheld.append(path)
        return out
    return value


def project(record: dict, consumer: str = "agentforce_data_graph") -> tuple[dict, list[str]]:
    """Return (projected_record, withheld_field_paths). Values of withheld fields are dropped."""
    pol = load()[consumer]
    tree = _allowed_tree(pol["allow"])
    withheld: list[str] = []
    rec = copy.deepcopy(record)
    # conditional rows: drop entitlements that are not ACTIVE
    if "entitlements" in rec:
        kept = [e for e in rec["entitlements"] if e.get("status") == "ACTIVE"]
        if len(kept) != len(rec["entitlements"]):
            withheld.append("entitlements[] where status != ACTIVE")
        rec["entitlements"] = kept
    projected = _project(rec, tree, withheld, "")
    # fixed-value fields: free text never passes, only a label from the policy's list
    for path, allowed in pol.get("fixed_values", {}).items():
        lst, fld = path.split("[].")
        for item in projected.get(lst, []) if isinstance(projected.get(lst), list) else []:
            if isinstance(item, dict) and fld in item and item[fld] not in allowed:
                item[fld] = "OTHER"
                note = f"{path} (free text, not on the fixed list)"
                if note not in withheld:
                    withheld.append(note)
    for never in pol.get("never", []):
        assert not _path_present(projected, never), f"policy violation: {never} survived projection"
    return projected, withheld


def _path_present(obj, path: str) -> bool:
    parts = path.split(".")
    nodes = [obj]
    for part in parts:
        nxt = []
        for n in nodes:
            if part.endswith("[]"):
                key = part[:-2]
                if isinstance(n, dict) and isinstance(n.get(key), list):
                    nxt.extend(n[key])
            elif isinstance(n, dict) and part in n:
                nxt.append(n[part])
        nodes = nxt
    return bool(nodes)


# ---------------------------------------------------------------------------
# Gate
# ---------------------------------------------------------------------------
@dataclass
class GateInput:
    verified_session: bool
    match_confidence: str | None
    profile_age_minutes: int | None


@dataclass
class GateDecision:
    mode: str                      # PERSONALIZED | GENERIC
    reasons: list[str] = field(default_factory=list)

    @property
    def personalize(self) -> bool:
        return self.mode == "PERSONALIZED"


def decide(g: GateInput) -> GateDecision:
    cfg = load()["gate"]
    reasons = []
    if cfg["require_verified_session"] and not g.verified_session:
        return GateDecision("GENERIC", ["no verified session (anonymous visitor)"])
    if g.match_confidence != cfg["require_match_confidence"]:
        reasons.append(f"identity match confidence is {g.match_confidence or 'NONE'}, needs "
                       f"{cfg['require_match_confidence']}")
    if g.profile_age_minutes is None or g.profile_age_minutes > cfg["max_profile_age_minutes"]:
        reasons.append(f"profile is stale ({g.profile_age_minutes} min old, max "
                       f"{cfg['max_profile_age_minutes']})")
    if reasons:
        return GateDecision("GENERIC", reasons)
    return GateDecision("PERSONALIZED", ["verified session", "HIGH confidence", "fresh profile"])
