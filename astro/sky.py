"""
The sky over a period (a day, a week or a month) — no natal chart, the same for everyone.
Feeds the public sign horoscopes: every date and position on those pages comes from here.

Days are local calendar days in `tz`. Positions are geocentric tropical longitudes.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

import swisseph as swe

from yearly import (ASPECT_ANGLES, PLANET_IDS, _eclipses, _local_midnight_jd, _lon, _lon_speed,
                    _norm180, _refine_zero, _sign_of, _targets, _tzinfo)

MAX_DAYS = 62
PLANETS = [p for p in PLANET_IDS if p != "Moon"]
LUNATIONS = [(0, "new_moon"), (90, "first_quarter"), (180, "full_moon"), (270, "last_quarter")]


def _local_time(jd: float, tzinfo) -> str:
    y, m, d, h = swe.revjul(jd)
    u = datetime(y, m, d, tzinfo=timezone.utc) + timedelta(hours=h)
    return u.astimezone(tzinfo).strftime("%H:%M")


def _crossing(f, a: float, b: float):
    """JD where f (an angle normalized to ±180) passes zero between a and b, else None."""
    fa, fb = f(a), f(b)
    if abs(fa) > 30 or abs(fb) > 30 or (fa < 0) == (fb < 0):
        return None
    return _refine_zero(f, a, b)


def _day_events(day: str, a: float, b: float, tzinfo) -> list:
    out = []

    def add(kind, jd=None, **kw):
        out.append({"type": kind, "date": day, **({"time": _local_time(jd, tzinfo)} if jd else {}), **kw})

    for angle, name in LUNATIONS:
        t = _crossing(lambda t: _norm180(_lon("Moon", t) - _lon("Sun", t) - angle), a, b)
        if t:
            add(name, t, sign=_sign_of(_lon("Moon", t)))
    for p in PLANETS:
        (la, va), (lb, vb) = _lon_speed(p, a), _lon_speed(p, b)
        if _sign_of(la) != _sign_of(lb):
            add("ingress", planet=p, sign=_sign_of(lb))
        if (va < 0) != (vb < 0):
            add("station", planet=p, sign=_sign_of(lb), direction="retrograde" if vb < 0 else "direct")
    for i, p1 in enumerate(PLANETS):
        for p2 in PLANETS[i + 1:]:
            for aspect in ASPECT_ANGLES:
                for target in _targets(0, aspect):
                    if _crossing(lambda t: _norm180(_lon(p1, t) - _lon(p2, t) - target), a, b):
                        add("aspect", planet1=p1, planet2=p2, aspect=aspect,
                            sign1=_sign_of(_lon(p1, b)), sign2=_sign_of(_lon(p2, b)))
    return out


def calculate_sky_period(start: str, end: str, tz: str = "UTC") -> dict:
    """Planet signs, Moon sign per day and dated events for the local days start..end (inclusive)."""
    d0, d1 = date.fromisoformat(start), date.fromisoformat(end)
    n = (d1 - d0).days + 1
    if not 1 <= n <= MAX_DAYS:
        raise ValueError(f"period must be 1 to {MAX_DAYS} days")
    tzinfo = _tzinfo(tz)
    edges = [_local_midnight_jd(d0 + timedelta(days=i), tzinfo) for i in range(n + 1)]

    days, events = [], []
    for i in range(n):
        day, a, b = (d0 + timedelta(days=i)).isoformat(), edges[i], edges[i + 1]
        noon = (a + b) / 2
        s0, s1 = _sign_of(_lon("Moon", a)), _sign_of(_lon("Moon", b))
        info = {"date": day, "moon_sign": _sign_of(_lon("Moon", noon)),
                "waxing": (_lon("Moon", noon) - _lon("Sun", noon)) % 360 < 180}
        if s0 != s1:
            # the Moon always moves forward: it enters s1 at the first degree of that sign
            edge = int(_lon("Moon", b) // 30) * 30
            info["moon_enters"] = {"sign": s1, "time": _local_time(
                _refine_zero(lambda t: _norm180(_lon("Moon", t) - edge), a, b), tzinfo)}
        days.append(info)
        events += _day_events(day, a, b, tzinfo)

    for year in range(d0.year, d1.year + 1):
        y0, y1 = _local_midnight_jd(date(year, 1, 1), tzinfo), _local_midnight_jd(date(year + 1, 1, 1), tzinfo)
        for e in _eclipses(year, tzinfo, y0, y1):
            if start <= e["date"] <= end:
                events.append({"type": "eclipse", "date": e["date"], "kind": e["kind"], "subtype": e["subtype"], "sign": e["sign"]})
    events.sort(key=lambda e: e["date"])

    planets = []
    for p in PLANETS:
        lon, speed = _lon_speed(p, (edges[0] + edges[1]) / 2)
        planets.append({"planet": p, "sign": _sign_of(lon), "retrograde": speed < 0})
    return {"start": start, "end": end, "tz": tz, "days": days, "planets": planets, "events": events}
