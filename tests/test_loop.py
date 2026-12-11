import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from eclipse.models import load_models
from eclipse.ledger import Ledger
from eclipse.loop import run_loop

def test():
    L = Ledger(os.path.join(tempfile.mkdtemp(), "t.db"))
    evs = list(run_loop("test domain", load_models(mock=True), L))
    stages = [e["n"] for e in evs if e["type"] == "stage"]
    assert stages == [1, 2, 3, 4, 5, 6], stages
    res = evs[-1]["candidates"]
    assert 0 < len(res) <= 5 and res == sorted(res, key=lambda c: -c["alpha"])
    assert all(c["bet_id"] for c in res)
    for e in res[0]["exams"]: assert e["model"] not in res[0]["proposers"], "author must not grade own idea"
    assert L.resolve(res[0]["bet_id"], True) and not L.resolve(res[0]["bet_id"], True)
    assert L.weights(), "calibration should produce weights"
    print("OK: 6 stages ran, authors never self-graded, ledger calibrated", len(res), "bets")
test()
