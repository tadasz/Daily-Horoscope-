"""Tests for /sky-period against published ephemeris facts. Run: cd astro && python test_sky.py (or pytest)."""
from sky import calculate_sky_period


def _events(sky, kind):
    return [e for e in sky["events"] if e["type"] == kind]


def test_day():
    # Full Moon 24 Dec 2026, 01:28 UTC, in Cancer
    sky = calculate_sky_period("2026-12-24", "2026-12-24", "Europe/Vilnius")
    full = _events(sky, "full_moon")
    assert [(e["date"], e["sign"], e["time"]) for e in full] == [("2026-12-24", "Cancer", "03:28")], full
    assert sky["days"][0]["moon_sign"] == "Cancer"
    assert {p["planet"]: p["sign"] for p in sky["planets"]}["Sun"] == "Capricorn"
    # The same Full Moon falls on the evening of the 23rd in New York
    assert _events(calculate_sky_period("2026-12-23", "2026-12-23", "America/New_York"), "full_moon")


def test_month():
    # 2027: Mercury turns retrograde 9 Feb and direct 3 Mar; annular solar eclipse 6 Feb; Sun enters Pisces 18 Feb
    sky = calculate_sky_period("2027-02-01", "2027-02-28", "UTC")
    assert len(sky["days"]) == 28
    assert ("Mercury", "retrograde", "2027-02-09") in [(e["planet"], e["direction"], e["date"]) for e in _events(sky, "station")]
    assert [(e["date"], e["kind"], e["subtype"]) for e in _events(sky, "eclipse")][0] == ("2027-02-06", "solar", "annular")
    assert ("Sun", "Pisces", "2027-02-18") in [(e["planet"], e["sign"], e["date"]) for e in _events(sky, "ingress")]
    assert len(_events(sky, "new_moon")) == 1 and len(_events(sky, "full_moon")) == 1
    # the Moon visits every sign in a month, and each change of sign has a time
    assert len({d["moon_sign"] for d in sky["days"]}) == 12
    assert 11 <= sum("moon_enters" in d for d in sky["days"]) <= 13


def test_limits():
    for bad in (("2027-02-02", "2027-02-01"), ("2027-01-01", "2027-12-31")):
        try:
            calculate_sky_period(*bad)
        except ValueError:
            continue
        raise AssertionError(bad)


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
