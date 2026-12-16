"""
Yearly calculations: slow-planet transits, eclipses, retrogrades, ingresses,
daily scores and pair (synastry) activations.

Pure computation, English keys/tags only. Uses Swiss Ephemeris directly
(pyswisseph, shipped with Kerykeion) for speed. Positions are geocentric
tropical longitudes; all dates are ISO strings (YYYY-MM-DD) in the person's
local time zone (natal `birth_data.tz` unless a `tz` is passed).
"""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from typing import Optional

import swisseph as swe

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None

FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED

PLANET_IDS = {
    "Sun": swe.SUN, "Moon": swe.MOON, "Mercury": swe.MERCURY, "Venus": swe.VENUS,
    "Mars": swe.MARS, "Jupiter": swe.JUPITER, "Saturn": swe.SATURN,
    "Uranus": swe.URANUS, "Neptune": swe.NEPTUNE, "Pluto": swe.PLUTO,
}

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
         "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]

ASPECT_ANGLES = {"conjunction": 0, "sextile": 60, "square": 90, "trine": 120, "opposition": 180}
SOFT = {"sextile", "trine"}
HARD = {"square", "opposition"}

SLOW_PLANETS = ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]
PERSONAL_POINTS = ["Sun", "Moon", "Mercury", "Venus", "Mars"]
ANGLE_POINTS = ["Ascendant", "MC"]

HOUSE_WORDS = {
    "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5, "sixth": 6,
    "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10, "eleventh": 11, "twelfth": 12,
}


# ---------------------------------------------------------------- helpers

def _norm180(x: float) -> float:
    """Normalize angle to (-180, 180]."""
    x = (x + 180.0) % 360.0 - 180.0
    return 180.0 if x == -180.0 else x


def _sign_of(lon: float) -> str:
    return SIGNS[int(lon % 360 // 30)]


@lru_cache(maxsize=200_000)
def _lon(body: str, jd: float) -> float:
    return swe.calc_ut(jd, PLANET_IDS[body], FLAGS)[0][0]


def _lon_speed(body: str, jd: float):
    r = swe.calc_ut(jd, PLANET_IDS[body], FLAGS)[0]
    return r[0], r[3]


def _tzinfo(tz: Optional[str]):
    if tz and ZoneInfo is not None:
        try:
            return ZoneInfo(tz)
        except Exception:
            pass
    if tz:
        try:
            import pytz
            return pytz.timezone(tz)
        except Exception:
            pass
    return timezone.utc


def _local_midnight_jd(d: date, tzinfo) -> float:
    """Julian day (UT) of local midnight starting date d."""
    if hasattr(tzinfo, "localize"):  # pytz
        local = tzinfo.localize(datetime(d.year, d.month, d.day))
    else:
        local = datetime(d.year, d.month, d.day, tzinfo=tzinfo)
    u = local.astimezone(timezone.utc)
    return swe.julday(u.year, u.month, u.day, u.hour + u.minute / 60 + u.second / 3600)


def _jd_to_local_date(jd: float, tzinfo) -> str:
    y, m, d, h = swe.revjul(jd)
    u = datetime(y, m, d, tzinfo=timezone.utc) + timedelta(hours=h)
    return u.astimezone(tzinfo).date().isoformat()


def _house_number(value) -> Optional[int]:
    if isinstance(value, int):
        return value
    if not value:
        return None
    word = str(value).lower().split("_")[0]
    return HOUSE_WORDS.get(word)


# ------------------------------------------------------------ natal parsing

def birth_time_known(natal_chart: dict, override: Optional[bool] = None) -> bool:
    """Whether the natal chart has a real birth time.

    Priority: explicit override > chart["birth_time_known"] > heuristic
    (12:00 exactly or no coordinates => treated as unknown)."""
    if override is not None:
        return bool(override)
    flag = natal_chart.get("birth_time_known")
    if flag is not None:
        return bool(flag)
    bd = natal_chart.get("birth_data") or {}
    if bd.get("lat") is None or bd.get("lng") is None:
        return False
    return not (bd.get("hour", 12) == 12 and (bd.get("minute") or 0) == 0)


class Natal:
    """Normalized natal data: point longitudes and house cusps."""

    def __init__(self, chart: dict, time_known: Optional[bool] = None):
        self.chart = chart
        self.time_known = birth_time_known(chart, time_known)
        self.tz = (chart.get("birth_data") or {}).get("tz") or "UTC"
        self.points: dict[str, float] = {}
        for p in chart.get("planets", []):
            self.points[p["name"]] = float(p["abs_pos"]) % 360
        self.cusps: list[float] = []
        houses = sorted(chart.get("houses", []), key=lambda h: h["house"])
        bd = chart.get("birth_data") or {}
        has_location = bd.get("lat") is not None and bd.get("lng") is not None
        if self.time_known and has_location and len(houses) == 12:
            self.cusps = [float(h["abs_pos"]) % 360 for h in houses]
            self.points["Ascendant"] = self.cusps[0]
            self.points["MC"] = self.cusps[9]
        if not self.time_known:
            # Moon can move ~6-7 deg either side of noon: not precise enough.
            self.points.pop("Moon", None)

    def personal_points(self) -> list[str]:
        names = PERSONAL_POINTS + (ANGLE_POINTS if self.cusps else [])
        return [n for n in names if n in self.points]

    def house_of(self, lon: float) -> Optional[int]:
        if not self.cusps:
            return None
        lon %= 360
        for i in range(12):
            a, b = self.cusps[i], self.cusps[(i + 1) % 12]
            span = (b - a) % 360
            if (lon - a) % 360 < span:
                return i + 1
        return None

    def natal_house_of_point(self, name: str) -> Optional[int]:
        if not self.cusps:
            return None
        if name == "Ascendant":
            return 1
        if name == "MC":
            return 10
        for p in self.chart.get("planets", []):
            if p["name"] == name:
                h = _house_number(p.get("house"))
                if h:
                    return h
        return self.house_of(self.points[name])


# -------------------------------------------------------- generic search

class Sampler:
    """Daily (UT noon) longitudes of bodies over a JD range."""

    def __init__(self, bodies, jd0: float, ndays: int):
        self.jd0 = float(math.floor(jd0))  # integer JD => 12:00 UT
        self.n = ndays
        self.lon = {b: [_lon(b, self.jd0 + i) for i in range(ndays)] for b in bodies}

    def jd(self, i: int) -> float:
        return self.jd0 + i


def _refine_zero(f, a: float, b: float, iters: int = 30) -> float:
    fa = f(a)
    for _ in range(iters):
        m = (a + b) / 2
        fm = f(m)
        if (fa <= 0) == (fm <= 0):
            a, fa = m, fm
        else:
            b = m
    return (a + b) / 2


def _aspect_windows(sampler: Sampler, body: str, target: float, orb: float):
    """Windows where body is within `orb` of longitude `target`.

    Returns list of (i_start, i_end, [exact_jd...], min_orb)."""
    lons = sampler.lon[body]
    d = [_norm180(l - target) for l in lons]
    out = []
    i = 0
    n = len(d)
    while i < n:
        if abs(d[i]) <= orb:
            j = i
            while j + 1 < n and abs(d[j + 1]) <= orb:
                j += 1
            exacts = []
            for k in range(max(i - 1, 0), min(j + 1, n - 1)):
                if d[k] == 0 or (d[k] < 0) != (d[k + 1] < 0):
                    if abs(d[k]) < 30 and abs(d[k + 1]) < 30:
                        jd = _refine_zero(lambda t: _norm180(_lon(body, t) - target),
                                          sampler.jd(k), sampler.jd(k + 1))
                        exacts.append(jd)
            out.append((i, j, exacts, min(abs(x) for x in d[i:j + 1])))
            i = j + 1
        else:
            i += 1
    return out


def _targets(natal_lon: float, aspect: str):
    a = ASPECT_ANGLES[aspect]
    if a in (0, 180):
        return [(natal_lon + a) % 360]
    return [(natal_lon + a) % 360, (natal_lon - a) % 360]


# ------------------------------------------------------- yearly transits

SLOW_ORB = {"Jupiter": 2.0, "Saturn": 2.0, "Uranus": 1.5, "Neptune": 1.5, "Pluto": 1.5}
PLANET_WEIGHT = {"Pluto": 10, "Uranus": 9, "Neptune": 8, "Saturn": 8.5, "Jupiter": 6.5,
                 "Mars": 4, "Venus": 3, "Mercury": 3, "Sun": 4, "Moon": 2}
ASPECT_WEIGHT = {"conjunction": 1.0, "opposition": 0.9, "square": 0.85, "trine": 0.7, "sextile": 0.5}
POINT_WEIGHT = {"Sun": 1.0, "Moon": 1.0, "Ascendant": 1.0, "MC": 0.9, "Venus": 0.8,
                "Mars": 0.8, "Mercury": 0.7, "Jupiter": 0.6, "Saturn": 0.6}


def _year_bounds(year: int, tzinfo):
    jd_start = _local_midnight_jd(date(year, 1, 1), tzinfo)
    jd_end = _local_midnight_jd(date(year + 1, 1, 1), tzinfo)
    return jd_start, jd_end


def _slow_transits(natal: Natal, year: int, tzinfo, sampler: Sampler, jd_start, jd_end):
    events = []
    for tp in SLOW_PLANETS:
        for point in natal.personal_points():
            for aspect in ASPECT_ANGLES:
                for target in _targets(natal.points[point], aspect):
                    for i0, i1, exacts, min_orb in _aspect_windows(sampler, tp, target, SLOW_ORB[tp]):
                        ws, we = sampler.jd(i0), sampler.jd(i1)
                        if we < jd_start or ws >= jd_end:
                            continue
                        in_year = [e for e in exacts if jd_start <= e < jd_end]
                        w = PLANET_WEIGHT[tp] * ASPECT_WEIGHT[aspect] * POINT_WEIGHT.get(point, 0.6)
                        if in_year:
                            w *= 1 + 0.1 * (len(in_year) - 1)
                        else:
                            w *= 0.6  # only the tail of a transit falls in this year
                        events.append({
                            "type": "transit_aspect",
                            "transit_planet": tp,
                            "aspect": aspect,
                            "natal_point": point,
                            "start": _jd_to_local_date(ws, tzinfo),
                            "end": _jd_to_local_date(we, tzinfo),
                            "exact": [_jd_to_local_date(e, tzinfo) for e in exacts],
                            "natal_house": natal.natal_house_of_point(point),
                            "transit_sign": _sign_of(target),
                            "orb": round(min_orb, 2),
                            "weight": round(min(w, 10.0), 1),
                        })
    return events


def _eclipses(year: int, tzinfo, jd_start, jd_end):
    """All solar & lunar eclipses with max time in [jd_start, jd_end)."""
    res = []
    jd = jd_start - 1
    while True:
        flag, tret = swe.sol_eclipse_when_glob(jd, FLAGS, 0)
        t = tret[0]
        if t >= jd_end:
            break
        if t >= jd_start:
            kind = ("total" if flag & swe.ECL_TOTAL else "annular" if flag & swe.ECL_ANNULAR
                    else "hybrid" if flag & swe.ECL_ANNULAR_TOTAL else "partial")
            res.append({"kind": "solar", "subtype": kind, "jd": t, "lon": _lon("Sun", t)})
        jd = t + 10
    jd = jd_start - 1
    while True:
        flag, tret = swe.lun_eclipse_when(jd, FLAGS, 0)
        t = tret[0]
        if t >= jd_end:
            break
        if t >= jd_start:
            kind = ("total" if flag & swe.ECL_TOTAL else "partial" if flag & swe.ECL_PARTIAL
                    else "penumbral")
            res.append({"kind": "lunar", "subtype": kind, "jd": t, "lon": _lon("Moon", t)})
        jd = t + 10
    res.sort(key=lambda e: e["jd"])
    for e in res:
        e["date"] = _jd_to_local_date(e["jd"], tzinfo)
        e["sign"] = _sign_of(e["lon"])
        e["degree"] = round(e["lon"] % 30, 2)
    return res


ECLIPSE_ORB = 3.0


def _eclipse_events(natal: Natal, eclipses, tzinfo):
    events = []
    for ec in eclipses:
        for point in natal.personal_points():
            for aspect in ("conjunction", "opposition"):
                target = (natal.points[point] + ASPECT_ANGLES[aspect]) % 360
                orb = abs(_norm180(ec["lon"] - target))
                if orb <= ECLIPSE_ORB:
                    base = 7.5 if ec["kind"] == "solar" else 6.5
                    if ec["subtype"] in ("total", "annular", "hybrid"):
                        base += 1
                    if ec["subtype"] == "penumbral":
                        base -= 1.5
                    w = base * ASPECT_WEIGHT[aspect] * POINT_WEIGHT.get(point, 0.6) * (1 - orb / 10)
                    d0 = datetime.fromisoformat(ec["date"]).date()
                    events.append({
                        "type": "eclipse",
                        "eclipse_kind": ec["kind"],
                        "eclipse_subtype": ec["subtype"],
                        "transit_planet": "Sun" if ec["kind"] == "solar" else "Moon",
                        "aspect": aspect,
                        "natal_point": point,
                        "start": (d0 - timedelta(days=14)).isoformat(),
                        "end": (d0 + timedelta(days=14)).isoformat(),
                        "exact": [ec["date"]],
                        "natal_house": natal.natal_house_of_point(point),
                        "transit_sign": ec["sign"],
                        "orb": round(orb, 2),
                        "weight": round(min(w, 10.0), 1),
                    })
    return events


RETRO_PLANETS = ["Mercury", "Venus", "Mars"]


def _speed(body, jd):
    return _lon_speed(body, jd)[1]


def _retrogrades(natal: Natal, tzinfo, jd_start, jd_end):
    events = []
    lo, hi = jd_start - 90, jd_end + 90  # Mars retro lasts ~80 days
    for body in RETRO_PLANETS:
        stations = []
        prev = _speed(body, lo)
        t = lo
        while t < hi:
            cur = _speed(body, t + 1)
            if (prev < 0) != (cur < 0):
                s = _refine_zero(lambda x: _speed(body, x), t, t + 1)
                stations.append((s, "retrograde" if cur < 0 else "direct"))
            prev = cur
            t += 1
        for k, (s, kind) in enumerate(stations):
            if kind != "retrograde":
                continue
            end = next((e for e, kd in stations[k + 1:] if kd == "direct"), None)
            if end is None or end < jd_start or s >= jd_end:
                continue
            lon_r, lon_d = _lon(body, s), _lon(body, end)
            span = (lon_r - lon_d) % 360  # retro arc length
            touched = []
            for p in natal.personal_points():
                if (lon_r - natal.points[p]) % 360 <= span:
                    touched.append(p)
            w = {"Mercury": 3.5, "Venus": 4.5, "Mars": 5.5}[body] + 1.0 * min(len(touched), 2)
            events.append({
                "type": "retrograde",
                "transit_planet": body,
                "aspect": None,
                "natal_point": touched[0] if touched else None,
                "natal_points_touched": touched,
                "start": _jd_to_local_date(s, tzinfo),
                "end": _jd_to_local_date(end, tzinfo),
                "exact": [_jd_to_local_date(s, tzinfo), _jd_to_local_date(end, tzinfo)],
                "natal_house": natal.house_of(lon_r) if natal.cusps else None,
                "transit_sign": _sign_of(lon_r),
                "end_sign": _sign_of(lon_d),
                "orb": None,
                "weight": round(min(w, 10.0), 1),
            })
    return events


def _ingresses(natal: Natal, tzinfo, sampler: Sampler, jd_start, jd_end):
    events = []
    for body in SLOW_PLANETS:
        lons = sampler.lon[body]
        by_sign = {}
        for i in range(sampler.n - 1):
            s0, s1 = int(lons[i] // 30), int(lons[i + 1] // 30)
            if s0 == s1:
                continue
            boundary = (max(s0, s1) * 30) % 360 if abs(s0 - s1) == 1 else 0.0
            t = _refine_zero(lambda x: _norm180(_lon(body, x) - boundary),
                             sampler.jd(i), sampler.jd(i + 1))
            if not (jd_start <= t < jd_end):
                continue
            new_sign = SIGNS[s1]
            ev = by_sign.setdefault(new_sign, {"times": [], "sign": new_sign,
                                               "lon": s1 * 30 + 0.01})
            ev["times"].append((t, s1 > s0 or (s0 == 11 and s1 == 0)))
        for sign, ev in by_sign.items():
            times = sorted(ev["times"])
            w = {"Jupiter": 5, "Saturn": 6, "Uranus": 6.5, "Neptune": 6, "Pluto": 7}[body]
            events.append({
                "type": "ingress",
                "transit_planet": body,
                "aspect": None,
                "natal_point": None,
                "sign": sign,
                "direction": ["forward" if fw else "retrograde" for _, fw in times],
                "start": _jd_to_local_date(times[0][0], tzinfo),
                "end": _jd_to_local_date(times[-1][0], tzinfo),
                "exact": [_jd_to_local_date(t, tzinfo) for t, _ in times],
                "natal_house": natal.house_of(ev["lon"]),
                "orb": None,
                "weight": float(w),
            })
    return events


def calculate_yearly_transits(natal_chart: dict, year: int, tz: Optional[str] = None,
                              time_known: Optional[bool] = None) -> dict:
    natal = Natal(natal_chart, time_known)
    tzinfo = _tzinfo(tz or natal.tz)
    jd_start, jd_end = _year_bounds(year, tzinfo)
    # Extended range so long slow-planet windows get full start/end dates.
    pad = 400
    sampler = Sampler(SLOW_PLANETS, jd_start - pad, int(jd_end - jd_start) + 2 * pad)
    eclipses = _eclipses(year, tzinfo, jd_start, jd_end)
    events = (_slow_transits(natal, year, tzinfo, sampler, jd_start, jd_end)
              + _eclipse_events(natal, eclipses, tzinfo)
              + _retrogrades(natal, tzinfo, jd_start, jd_end)
              + _ingresses(natal, tzinfo, sampler, jd_start, jd_end))

    def sort_key(e):
        first_in_year = next((x for x in e["exact"] if x.startswith(str(year))), None)
        return (first_in_year or max(e["start"], f"{year}-01-01"), -e["weight"])

    events.sort(key=sort_key)
    return {
        "year": year,
        "birth_time_known": natal.time_known,
        "tz": tz or natal.tz,
        "events": events,
        "eclipses": [{k: v for k, v in e.items() if k not in ("jd", "lon")} for e in eclipses],
    }


# ------------------------------------------------------------ day scores

DAY_BODIES = ["Moon", "Sun", "Venus", "Mars", "Jupiter", "Saturn"]
DAY_ORB = {"Moon": 1.5, "Sun": 1.0, "Venus": 1.0, "Mars": 1.0, "Jupiter": 1.0, "Saturn": 1.0}
DAY_BODY_WEIGHT = {"Moon": 1.0, "Sun": 1.5, "Venus": 1.8, "Mars": 2.0, "Jupiter": 1.4, "Saturn": 1.6}
DAY_NATAL_POINTS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Ascendant", "MC"]

BENEFIC = {"Venus", "Jupiter"}
MALEFIC = {"Mars", "Saturn"}

AREA_PLANETS = {
    "love": {"Venus", "Moon"},
    "work": {"Sun", "Saturn", "Mercury", "Mars", "MC"},
    "money": {"Venus", "Jupiter"},
    "health": {"Mars", "Sun", "Moon", "Ascendant"},
}
AREA_HOUSES = {"love": {5, 7}, "work": {6, 10}, "money": {2, 8}, "health": {1, 6}}


def _aspect_polarity(t: str, n: str, aspect: str) -> float:
    """+ supportive, - challenging, in [-1, 1]."""
    pair = {t, n}
    if aspect in SOFT:
        return 1.0 if aspect == "trine" else 0.7
    if aspect in HARD:
        if pair & BENEFIC and not pair & MALEFIC:
            return -0.4 if aspect == "square" else -0.3
        return -1.0 if aspect == "square" else -0.8
    # conjunction
    if t in BENEFIC:
        return 1.0
    if t in MALEFIC:
        return -0.8 if n in ("Sun", "Moon", "Ascendant", "Venus", "Mars") else -0.5
    return 0.4


def _min_dist_over_day(l0: float, l1: float, target: float) -> float:
    d0, d1 = _norm180(l0 - target), _norm180(l1 - target)
    if (d0 < 0) != (d1 < 0) and abs(d0) < 30 and abs(d1) < 30:
        return 0.0
    return min(abs(d0), abs(d1))


def _squash(x: float, k: float) -> float:
    return round(10 * math.tanh(x / k), 1)


def _pick_days(days, key, n=4, reverse=False):
    """Pick up to n days by key, avoiding adjacent days."""
    chosen = []
    for d in sorted(days, key=key, reverse=reverse):
        if any(abs((d["_d"] - c["_d"]).days) <= 1 for c in chosen):
            continue
        chosen.append(d)
        if len(chosen) == n:
            break
    return sorted(c["date"] for c in chosen)


def calculate_day_scores(natal_chart: dict, year: int, tz: Optional[str] = None,
                         time_known: Optional[bool] = None, include_days: bool = True) -> dict:
    natal = Natal(natal_chart, time_known)
    tzinfo = _tzinfo(tz or natal.tz)
    points = [p for p in DAY_NATAL_POINTS if p in natal.points]

    d = date(year, 1, 1)
    ndays = (date(year + 1, 1, 1) - d).days
    mids = [_local_midnight_jd(d + timedelta(days=i), tzinfo) for i in range(ndays + 1)]
    pos = {b: [_lon(b, jd) for jd in mids] for b in DAY_BODIES}

    targets = []  # (natal_point, aspect, target_lon)
    for p in points:
        for asp in ASPECT_ANGLES:
            for t in _targets(natal.points[p], asp):
                targets.append((p, asp, t))

    days = []
    for i in range(ndays):
        total = 0.0
        areas = {a: 0.0 for a in AREA_PLANETS}
        hits = []
        for b in DAY_BODIES:
            l0, l1 = pos[b][i], pos[b][i + 1]
            orb = DAY_ORB[b]
            for p, asp, tgt in targets:
                if b == p and b in ("Jupiter", "Saturn"):
                    continue  # skip returns/cycles of slow bodies here
                dist = _min_dist_over_day(l0, l1, tgt)
                if dist > orb:
                    continue
                tight = 1 - 0.5 * dist / orb
                pw = 1.25 if p in ("Sun", "Moon", "Ascendant") else 1.0
                c = _aspect_polarity(b, p, asp) * DAY_BODY_WEIGHT[b] * tight * pw
                total += c
                house = natal.house_of(tgt) if natal.cusps else None
                for a, planets in AREA_PLANETS.items():
                    if b in planets or p in planets or (house and house in AREA_HOUSES[a]):
                        areas[a] += c
                hits.append((abs(c), f"{b.lower()}_{asp}_{p.lower()}"))
        # Small lunar-phase tone: new/full moon days are slightly tense.
        phase = (pos["Moon"][i] - pos["Sun"][i]) % 360
        if phase < 12 or 174 < phase < 186:
            total -= 0.3
            hits.append((0.3, "new_moon" if phase < 12 else "full_moon"))
        hits.sort(reverse=True)
        cur = d + timedelta(days=i)
        days.append({"date": cur.isoformat(), "_d": cur, "_raw": total,
                     "_areas": areas, "reasons": [tag for _, tag in hits[:4]]})

    # Scores are relative to the person's own year (centred on the median day,
    # scaled by spread) so every chart gets a usable spread of good/bad days.
    def _scaler(values):
        vs = sorted(values)
        med = vs[len(vs) // 2]
        sd = math.sqrt(sum((v - med) ** 2 for v in vs) / len(vs)) or 1.0
        return lambda v: round(10 * math.tanh((v - med) / (1.5 * sd)), 1)

    sc_total = _scaler([x["_raw"] for x in days])
    sc_area = {a: _scaler([x["_areas"][a] for x in days]) for a in AREA_PLANETS}
    for x in days:
        x["score"] = sc_total(x["_raw"])
        for a in AREA_PLANETS:
            x[a] = sc_area[a](x["_areas"][a])

    # Fateful months: major yearly events with exact hits in the month.
    yearly = calculate_yearly_transits(natal_chart, year, tz, time_known)
    fateful_months = set()
    for e in yearly["events"]:
        if e["type"] in ("transit_aspect", "eclipse") and e["weight"] >= 6.5:
            for x in e["exact"]:
                if x.startswith(f"{year}-"):
                    fateful_months.add(int(x[5:7]))

    months = []
    for m in range(1, 13):
        md = [x for x in days if x["_d"].month == m]
        mean = sum(x["score"] for x in md) / len(md)
        area_means = {a: sum(x[a] for x in md) / len(md) for a in AREA_PLANETS}
        if m in fateful_months:
            verdict = "fateful"
        elif mean >= -0.5:
            verdict = "favorable"
        else:
            verdict = "tense"
        months.append({
            "month": m,
            "mean_score": round(mean, 2),
            "lucky_days": _pick_days(md, key=lambda x: x["_raw"], reverse=True),
            "difficult_days": _pick_days(md, key=lambda x: x["_raw"]),
            "verdict": verdict,
            "strongest_area": max(area_means, key=area_means.get),
            "area_means": {a: round(v, 2) for a, v in area_means.items()},
        })

    best = max(months, key=lambda x: x["mean_score"])
    # Absolute tone of the year from slow transits/eclipses (comparable between people).
    tone = 0.0
    for e in yearly["events"]:
        if e["type"] == "transit_aspect" and any(x.startswith(f"{year}-") for x in e["exact"]):
            tone += _aspect_polarity(e["transit_planet"], e["natal_point"], e["aspect"]) * e["weight"]
        elif e["type"] == "eclipse":
            tone -= 0.3 * e["weight"]
    year_score = 10 * math.tanh(tone / 20)
    superlatives = {
        "best_day": max(days, key=lambda x: x["_raw"])["date"],
        "hardest_day": min(days, key=lambda x: x["_raw"])["date"],
    }
    for a in AREA_PLANETS:
        superlatives[f"best_{a}_day"] = max(days, key=lambda x: x[a])["date"]
    for x in days:
        x.pop("_d"), x.pop("_raw"), x.pop("_areas")
        x["reasons"] = x.pop("reasons")  # keep reasons last
    out = {
        "year": year,
        "birth_time_known": natal.time_known,
        "tz": tz or natal.tz,
        "best_month": best["month"],
        "worst_month": min(months, key=lambda x: x["mean_score"])["month"],
        "year_score": round(year_score, 1),
        "superlatives": superlatives,
        "months": months,
    }
    if include_days:
        out["days"] = days
    return out


# ------------------------------------------------------- pair connections

SYN_POINTS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"]
SYN_PERSONAL = {"Sun", "Moon", "Mercury", "Venus", "Mars"}
SYN_ORB = {"conjunction": 6, "opposition": 6, "square": 5, "trine": 5, "sextile": 4}
# Pairs never used (romance/attraction territory).
SYN_EXCLUDED = [frozenset({"Venus", "Mars"})]


def _syn_topic(p1: str, p2: str, aspect: str) -> Optional[str]:
    """Map a cross-aspect to a non-romantic topic (None = not used)."""
    pair = {p1, p2}
    if frozenset(pair) in SYN_EXCLUDED:
        return None
    if aspect in HARD:
        return "conflict"
    if aspect == "conjunction" and (
            ("Mars" in pair and (pair - {"Mars"} or {"Mars"}) & {"Sun", "Moon", "Mercury", "Mars"})
            or pair == {"Saturn", "Moon"}):
        return "conflict"
    # soft aspects and remaining conjunctions

    def other(x):
        rest = pair - {x}
        return rest.pop() if rest else x

    if "Jupiter" in pair:
        o = other("Jupiter")
        if o in ("Venus", "Jupiter", "Saturn"):
            return "money"
        if o in ("Sun", "Mercury", "Mars"):
            return "travel"
        return "support"  # Moon
    if "Saturn" in pair:
        o = other("Saturn")
        if o in ("Sun", "Mercury", "Mars", "Saturn"):
            return "work"
        if o == "Venus":
            return "money"
        return "support"  # Moon
    if "Mars" in pair:
        return "work" if other("Mars") in ("Sun", "Mercury", "Mars") else "support"
    if pair == {"Sun", "Moon"} or pair == {"Moon", "Mercury"}:
        return "support"
    if pair <= {"Sun", "Mercury"}:
        return "work"
    if pair == {"Venus", "Mercury"}:
        return "money"
    return "harmony"


ACTIVATORS = {"Sun": 1.5, "Mars": 2.0, "Jupiter": 2.0, "Saturn": 2.0}
ACTIVATOR_WEIGHT = {"Sun": 0.6, "Mars": 0.8, "Jupiter": 1.0, "Saturn": 1.0}


def calculate_pair_connections(chart_a: dict, chart_b: dict, year: int,
                               tz: Optional[str] = None,
                               time_known_a: Optional[bool] = None,
                               time_known_b: Optional[bool] = None,
                               max_events: int = 40) -> dict:
    a = Natal(chart_a, time_known_a)
    b = Natal(chart_b, time_known_b)
    tzinfo = _tzinfo(tz or a.tz)
    jd_start, jd_end = _year_bounds(year, tzinfo)

    synastry = []
    for pa in SYN_POINTS:
        if pa not in a.points:
            continue
        for pb in SYN_POINTS:
            if pb not in b.points or not ({pa, pb} & SYN_PERSONAL):
                continue
            diff = abs(_norm180(a.points[pa] - b.points[pb]))
            for asp, ang in ASPECT_ANGLES.items():
                orb = abs(diff - ang)
                if orb <= SYN_ORB[asp]:
                    topic = _syn_topic(pa, pb, asp)
                    if topic:
                        strength = (ASPECT_WEIGHT[asp] * (1 - orb / (SYN_ORB[asp] + 1))
                                    * (1.2 if {pa, pb} <= SYN_PERSONAL else 1.0))
                        synastry.append({
                            "a_point": pa, "b_point": pb, "aspect": asp,
                            "orb": round(orb, 2), "topic": topic,
                            "strength": round(min(strength * 10, 10), 1),
                            "tag": f"a_{pa.lower()}_{asp}_b_{pb.lower()}",
                        })
                    break
    synastry.sort(key=lambda s: -s["strength"])
    synastry = synastry[:12]

    sampler = Sampler(list(ACTIVATORS), jd_start - 30, int(jd_end - jd_start) + 60)
    events = []
    for s in synastry:
        for who, natal, point in (("a", a, s["a_point"]), ("b", b, s["b_point"])):
            for tp, orb in ACTIVATORS.items():
                for asp in ("conjunction", "opposition"):
                    tgt = (natal.points[point] + ASPECT_ANGLES[asp]) % 360
                    for i0, i1, exacts, min_orb in _aspect_windows(sampler, tp, tgt, orb):
                        ws, we = sampler.jd(i0), sampler.jd(i1)
                        if we < jd_start or ws >= jd_end:
                            continue
                        topic = s["topic"]
                        if tp == "Saturn" and topic == "harmony":
                            topic = "support"
                        if tp == "Mars" and asp == "opposition" and topic in ("harmony", "support"):
                            topic = "conflict"
                        if tp == "Jupiter" and topic == "harmony" and asp == "conjunction":
                            topic = "travel" if point in ("Sun", "Mercury") else topic
                        strength = (s["strength"] * ACTIVATOR_WEIGHT[tp]
                                    * (1.0 if asp == "conjunction" else 0.8))
                        events.append({
                            "topic": topic,
                            "start": _jd_to_local_date(max(ws, jd_start), tzinfo),
                            "end": _jd_to_local_date(min(we, jd_end - 0.01), tzinfo),
                            "exact": [_jd_to_local_date(e, tzinfo) for e in exacts
                                      if jd_start <= e < jd_end],
                            "strength": round(min(strength, 10), 1),
                            "reason": f"transit_{tp.lower()}_{asp}_{who}_{point.lower()}",
                            "synastry": s["tag"],
                            "transit_planet": tp,
                            "activated_person": who,
                            "activated_point": point,
                        })
    events.sort(key=lambda e: -e["strength"])
    events = sorted(events[:max_events], key=lambda e: (e["start"], -e["strength"]))
    topics = {}
    for s in synastry:
        topics[s["topic"]] = round(topics.get(s["topic"], 0) + s["strength"], 1)
    return {
        "year": year,
        "birth_time_known": {"a": a.time_known, "b": b.time_known},
        "tz": tz or a.tz,
        "synastry": [{k: v for k, v in s.items()} for s in synastry],
        "topic_totals": topics,
        "events": events,
    }
