"""Identity resolution: the rulesets, the scorer, and the ambiguity guard.

This is a faithful *simulation* of Data 360 identity-resolution match rules, so the rules
can be inspected and scored against ground truth before anyone configures an org.

In production:
  * R1 maps to an exact-normalized Email match rule.
  * R2 maps to a fuzzy-name rule AND an exact match on the MDM parent party id
    (a field mastered by Informatica MDM, ingested as a party identifier).
  * The freemail condition maps to a formula field on the source DMO (is_freemail__c).
  * The ambiguity guard maps to a Calculated Insight over the Unified Link Individual DMO:
    COUNT(source records) GROUP BY unified id, division  > 1
    OR COUNT(DISTINCT work email) > 1 OR COUNT(DISTINCT personal email) > 1
    =>  identity_match_confidence = LOW.
"""
from __future__ import annotations

import itertools
from collections import defaultdict

from .synth import FREEMAIL_DOMAIN, NICK

RULESETS = ("email_only", "naive", "tuned", "tuned_v2")
_INV_NICK = {v: k for k, v in NICK.items()}


def norm_email(e: str) -> str:
    return e.strip().lower()


def norm_first(f: str) -> str:
    return _INV_NICK.get(f, f).lower()


def is_freemail(email: str) -> bool:
    return email.lower().endswith("@" + FREEMAIL_DOMAIN)


def same_name(a: dict, b: dict) -> bool:
    return (norm_first(a["first_name"]) == norm_first(b["first_name"])
            and a["last_name"].lower() == b["last_name"].lower())


def match(a: dict, b: dict, ruleset: str) -> str | None:
    """Return the rule that links a and b, or None. Rule order matters: R1 first."""
    if norm_email(a["email"]) == norm_email(b["email"]):
        return "R1_exact_email"
    if ruleset == "naive" and same_name(a, b):
        return "R2_name_only"
    if ruleset == "tuned" and same_name(a, b) and a["mdm_parent_id"] == b["mdm_parent_id"]:
        return "R2_name+MDM_parent"
    if ruleset == "tuned_v2" and same_name(a, b) and a["mdm_parent_id"] == b["mdm_parent_id"] \
            and (is_freemail(a["email"]) or is_freemail(b["email"])):
        return "R2_name+MDM_parent+freemail"
    return None


def score(rows: list[dict], ruleset: str) -> dict:
    """Pairwise precision/recall over cross-division pairs (same method as the evidence pack)."""
    tp = fp = fn = 0
    fps, fns, by_rule = [], [], defaultdict(int)
    for a, b in itertools.combinations(rows, 2):
        if a["division"] == b["division"]:
            continue
        truth = a["ground_truth_person_id"] == b["ground_truth_person_id"]
        m = match(a, b, ruleset)
        if m:
            by_rule[m] += 1
        if m and truth:
            tp += 1
        elif m and not truth:
            fp += 1
            fps.append((a["source_record_id"], b["source_record_id"], m))
        elif truth and not m:
            fn += 1
            fns.append((a["source_record_id"], b["source_record_id"], b["planted_case"]))
    prec = tp / (tp + fp) if tp + fp else 1
    rec = tp / (tp + fn) if tp + fn else 1
    missed = defaultdict(int)
    for x in fns:
        missed[x[2]] += 1
    return dict(ruleset=ruleset, cross_division_true_pairs=tp + fn, true_pos=tp, false_pos=fp,
                false_neg=fn, precision=round(prec, 4), recall=round(rec, 4),
                matches_by_rule=dict(by_rule), sample_false_merges=fps[:5],
                missed_by_case=dict(sorted(missed.items())))


class _UF:
    def __init__(self, n):
        self.p = list(range(n))

    def find(self, x):
        while self.p[x] != x:
            self.p[x] = self.p[self.p[x]]
            x = self.p[x]
        return x

    def union(self, a, b):
        self.p[self.find(a)] = self.find(b)


def resolve(rows: list[dict], ruleset: str) -> dict:
    """Transitive clustering, the way unified profiles actually form.

    Returns {source_record_id: cluster} where cluster has members, the rules that fired,
    and the ambiguity-guard verdict. Uses blocking (email, last name) so it runs in
    milliseconds instead of comparing every pair.
    """
    n = len(rows)
    uf = _UF(n)
    blocks = defaultdict(list)
    for i, r in enumerate(rows):
        blocks["e:" + norm_email(r["email"])].append(i)
        blocks["l:" + r["last_name"].lower()].append(i)
    links = []
    seen = set()
    for idx in blocks.values():
        for i, j in itertools.combinations(idx, 2):
            if (i, j) in seen:
                continue
            seen.add((i, j))
            m = match(rows[i], rows[j], ruleset)
            if m:
                uf.union(i, j)
                links.append((i, j, m))
    groups = defaultdict(list)
    for i in range(n):
        groups[uf.find(i)].append(i)
    rules_by_root = defaultdict(set)
    for i, j, m in links:
        rules_by_root[uf.find(i)].add(m)
    out = {}
    for root, members in groups.items():
        recs = [rows[i] for i in members]
        per_div = defaultdict(int)
        for r in recs:
            per_div[r["division"]] += 1
        same_division = any(c > 1 for c in per_div.values())
        # Second signal (ADR 0003): one person has one work email and one personal email.
        # Two distinct work emails, or two distinct personal emails, means two people.
        emails = {norm_email(r["email"]) for r in recs}
        n_free = sum(1 for e in emails if is_freemail(e))
        email_conflict = n_free > 1 or len(emails) - n_free > 1
        ambiguous = same_division or email_conflict
        humans = sorted({r["ground_truth_person_id"] for r in recs})
        cluster = dict(
            unified_individual_id="UI-" + min(r["source_record_id"] for r in recs),
            members=[r["source_record_id"] for r in recs],
            rules_fired=sorted(rules_by_root[root]),
            guard_ambiguous=ambiguous,
            guard_same_division=same_division,
            guard_email_conflict=email_conflict,
            guard_reason=("two or more source records from the same division in one profile"
                          if same_division else
                          "two different work emails or two different personal emails in one profile"
                          if email_conflict else None),
            # ground truth is only used for scoring and for the console's "what really happened" view
            ground_truth_people=humans,
            is_false_merge=len(humans) > 1,
        )
        for r in recs:
            out[r["source_record_id"]] = cluster
    return out


def confidence(cluster: dict, guard_enabled: bool = True) -> str:
    if guard_enabled and cluster["guard_ambiguous"]:
        return "LOW"
    return "HIGH"


def cluster_report(rows: list[dict], ruleset: str) -> dict:
    """Profile-level view: how many unified profiles mix two humans, with and without the guard."""
    res = resolve(rows, ruleset)
    clusters = {c["unified_individual_id"]: c for c in res.values()}
    multi = [c for c in clusters.values() if len(c["members"]) > 1]
    false_merged = [c for c in multi if c["is_false_merge"]]
    caught = [c for c in false_merged if c["guard_ambiguous"]]
    blocked_true = [c for c in multi if c["guard_ambiguous"] and not c["is_false_merge"]]
    return dict(ruleset=ruleset, unified_profiles=len(clusters),
                multi_record_profiles=len(multi),
                false_merged_profiles=len(false_merged),
                false_merged_caught_by_guard=len(caught),
                false_merged_reaching_agent=len(false_merged) - len(caught),
                true_profiles_blocked_by_guard=len(blocked_true))
