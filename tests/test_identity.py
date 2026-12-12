"""The identity layer is the riskiest assumption, so it gets the hardest tests."""
import csv
import io
import hashlib

import pytest

from trustgate import identity, synth

GATE_PRECISION, GATE_RECALL = 0.98, 0.85
# sha256 of the evidence-pack CSV, so the dataset cannot drift silently
EVIDENCE_CSV_SHA256 = "9fad538008c46612743ce9c126f131e3e238debb72845bd4449c7e1a553c6ac9"


def _csv_bytes():
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=synth.FIELDS, lineterminator="\r\n")
    w.writeheader()
    w.writerows(synth.contacts())
    return buf.getvalue().encode()


def test_dataset_is_reproducible():
    assert len(synth.contacts()) == 1097
    assert hashlib.sha256(_csv_bytes()).hexdigest() == EVIDENCE_CSV_SHA256


@pytest.mark.parametrize("ruleset,precision,recall,false_pos", [
    ("email_only", 1.0, 0.8198, 0),
    ("naive", 0.5437, 1.0, 517),
    ("tuned", 0.9731, 1.0, 17),
    ("tuned_v2", 1.0, 1.0, 0),
])
def test_scorecard_matches_evidence_pack(ruleset, precision, recall, false_pos):
    s = identity.score(synth.contacts(), ruleset)
    assert (s["precision"], s["recall"], s["false_pos"]) == (precision, recall, false_pos)


def test_only_tuned_v2_passes_the_rollout_gate():
    passing = [r for r in identity.RULESETS
               if (s := identity.score(synth.contacts(), r))["precision"] >= GATE_PRECISION
               and s["recall"] >= GATE_RECALL]
    assert passing == ["tuned_v2"]


def test_email_only_misses_personal_emails():
    s = identity.score(synth.contacts(), "email_only")
    assert s["missed_by_case"]["personal_email"] == 90


def test_guard_stops_every_false_merge_for_tuned_v2_even_with_a_collision():
    rep = identity.cluster_report(synth.contacts_with_collision(), "tuned_v2")
    assert rep["false_merged_profiles"] == 1            # the two Maya Chens
    assert rep["false_merged_reaching_agent"] == 0       # ... and the guard stops it
    assert rep["true_profiles_blocked_by_guard"] == 0    # ... at no cost to real profiles


def test_guard_catches_every_false_merge_for_tuned_but_the_ruleset_still_matters():
    """With both signals the guard stops all 9 false-merged profiles under `tuned`. Each one becomes a
    generic conversation, so a loose ruleset still costs recognition: the ruleset and the guard are both needed."""
    rep = identity.cluster_report(synth.contacts(), "tuned")
    assert rep["false_merged_profiles"] == 9
    assert rep["false_merged_reaching_agent"] == 0
    assert rep["true_profiles_blocked_by_guard"] == 0


def test_maya_resolves_across_corporate_and_personal_email():
    res = identity.resolve(synth.contacts(), "tuned_v2")
    c = res["ENERGY-00113"]
    assert set(c["members"]) == {"RATINGS-00112", "ENERGY-00113", "MI-00114"}
    assert "R2_name+MDM_parent+freemail" in c["rules_fired"]
    assert identity.confidence(c) == "HIGH"


def test_maya_is_ambiguous_once_a_second_maya_exists():
    c = identity.resolve(synth.contacts_with_collision(), "tuned_v2")["ENERGY-00113"]
    assert c["is_false_merge"] and c["guard_ambiguous"]
    assert identity.confidence(c, guard_enabled=True) == "LOW"
    assert identity.confidence(c, guard_enabled=False) == "HIGH"   # what you'd ship without the guard
