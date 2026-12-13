"""Smoke tests for yearly endpoints. Run: cd astro && python test_yearly.py (or pytest)."""
import json
import os
import time

from fastapi.testclient import TestClient

from app import app

client = TestClient(app)
SAMPLES = os.path.join(os.path.dirname(__file__), "samples")

KNOWN = {"name": "A", "year": 1985, "month": 6, "day": 15, "hour": 14, "minute": 30,
         "lat": 54.6872, "lng": 25.2797, "tz": "Europe/Vilnius"}
UNKNOWN = {"name": "B", "year": 1990, "month": 2, "day": 3,
           "lat": 54.6872, "lng": 25.2797, "tz": "Europe/Vilnius"}
ROMANCE = {"love", "romance", "attraction", "passion", "sex", "flirt"}


def _chart(data):
    r = client.post("/natal-chart", json=data)
    assert r.status_code == 200, r.text
    return r.json()["chart"]


def _save(name, obj):
    os.makedirs(SAMPLES, exist_ok=True)
    with open(os.path.join(SAMPLES, name), "w") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)


def test_flags():
    assert _chart(KNOWN)["birth_time_known"] is True
    assert _chart(UNKNOWN)["birth_time_known"] is False


def test_yearly_transits(save=False):
    for data in (KNOWN, UNKNOWN):
        chart = _chart(data)
        t = time.time()
        r = client.post("/yearly-transits", json={"natal_chart": chart, "year": 2027})
        dt = time.time() - t
        assert r.status_code == 200, r.text
        res = r.json()
        ev = res["events"]
        assert ev and dt < 10
        types = {e["type"] for e in ev}
        assert {"transit_aspect", "retrograde"} <= types
        for e in ev:
            assert set(e) >= {"type", "transit_planet", "aspect", "natal_point", "start", "end",
                              "exact", "natal_house", "orb", "weight"}
            assert 0 <= e["weight"] <= 10
        if not chart["birth_time_known"]:
            pts = {e["natal_point"] for e in ev}
            assert not pts & {"Moon", "Ascendant", "MC"}
            assert all(e["natal_house"] is None for e in ev)
        print(f"yearly-transits {data['name']}: {len(ev)} events in {dt:.2f}s, types={sorted(types)}")
        if save and data is KNOWN:
            _save("yearly_transits.json", res)


def test_day_scores(save=False):
    for data in (KNOWN, UNKNOWN):
        chart = _chart(data)
        t = time.time()
        r = client.post("/day-scores", json={"natal_chart": chart, "year": 2027})
        dt = time.time() - t
        assert r.status_code == 200, r.text
        res = r.json()
        assert len(res["days"]) == 365 and len(res["months"]) == 12 and dt < 10
        for d in res["days"]:
            for k in ("score", "love", "work", "money", "health"):
                assert -10 <= d[k] <= 10
        for m in res["months"]:
            assert 3 <= len(m["lucky_days"]) <= 4 and 3 <= len(m["difficult_days"]) <= 4
            assert m["verdict"] in ("favorable", "tense", "fateful")
        scores = [d["score"] for d in res["days"]]
        verdicts = [m["verdict"] for m in res["months"]]
        print(f"day-scores {data['name']}: {dt:.2f}s, score range {min(scores)}..{max(scores)}, "
              f"best_month={res['best_month']} year_score={res['year_score']} verdicts={verdicts}")
        if save and data is KNOWN:
            _save("day_scores.json", res)


def test_pair_connections(save=False):
    a, b = _chart(KNOWN), _chart(UNKNOWN)
    t = time.time()
    r = client.post("/pair-connections", json={"chart_a": a, "chart_b": b, "year": 2027})
    dt = time.time() - t
    assert r.status_code == 200, r.text
    res = r.json()
    assert res["synastry"] and res["events"] and dt < 10
    allowed = {"money", "work", "conflict", "harmony", "travel", "support"}
    for e in res["events"]:
        assert e["topic"] in allowed
        assert not any(w in e["reason"] for w in ROMANCE)
    for s in res["synastry"]:
        assert {s["a_point"], s["b_point"]} != {"Venus", "Mars"}
        assert "Moon" != s["b_point"]  # B has unknown birth time
    print(f"pair-connections: {len(res['synastry'])} synastry, {len(res['events'])} events in {dt:.2f}s")
    if save:
        _save("pair_connections.json", res)


if __name__ == "__main__":
    test_flags()
    test_yearly_transits(save=True)
    test_day_scores(save=True)
    test_pair_connections(save=True)
    print("OK")
