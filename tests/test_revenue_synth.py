import yaml
from pathlib import Path

from trustgate import revenue_synth as rs


def test_deterministic_and_sized():
    assert rs.opportunities() == rs.opportunities()
    s = rs.summary()
    assert s["campaigns"] == 8 and s["leads"] == 320 and s["cases"] == 120
    assert 200 <= s["opportunities"] <= 320


def test_division_travels_in_standard_fields():
    divs = {v[0] for v in rs.DIVISIONS.values()}
    for o in rs.opportunities():
        channel, div = o["LeadSource"].split(" · ")
        assert channel in rs.CHANNELS and div in divs
    assert {l["LeadSource"].split(" · ")[1] for l in rs.leads()} <= divs


def test_northbridge_matches_account_360():
    nb = [o for o in rs.opportunities() if o["account"] == rs.NORTHBRIDGE]
    assert any("RatingsDirect" in o["Name"] and o["StageName"] == "Needs Analysis" for o in nb)
    assert not any("Indices" in o["LeadSource"] for o in nb)  # Indices is whitespace


def test_spec_references_resolve():
    spec = yaml.safe_load((Path(__file__).parents[1] / "semantic" / "one_buyer_revenue.yaml").read_text())
    import re
    calcs = spec["calculated_dimensions"] + spec["calculated_measurements"]
    for c in calcs:
        for obj, f in re.findall(r"\{(\w+)\.(\w+)\}", c["expression"]):
            assert f in spec["objects"][obj]["fields"], (c["apiName"], obj, f)
    for r in spec["relationships"]:
        for side in (r["left"], r["right"]):
            obj, f = side.split(".")
            assert f in spec["objects"][obj]["fields"]
    names = {c["apiName"] for c in spec["calculated_measurements"]}
    assert all(m["measurement"] in names for m in spec["metrics"])
