"""
Astrology microservice — provides natal chart and daily transit calculations.
Powered by Kerykeion (Swiss Ephemeris / NASA JPL data).
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date
from astro_service import calculate_natal_chart, calculate_daily_transits, get_current_sky
from sky import calculate_sky_period
from yearly import calculate_yearly_transits, calculate_day_scores, calculate_pair_connections

app = FastAPI(title="Horoscope Astrology Service")


class BirthData(BaseModel):
    name: str
    year: int
    month: int
    day: int
    hour: Optional[int] = 12  # default to noon if unknown
    minute: Optional[int] = 0
    city: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    tz: Optional[str] = "UTC"
    # None = infer: known if `hour` was explicitly sent
    birth_time_known: Optional[bool] = None


class TransitRequest(BaseModel):
    natal_chart: dict  # the natal chart data from /natal-chart
    date: Optional[str] = None  # ISO date string, defaults to today


@app.get("/health")
def health():
    return {"status": "ok", "engine": "kerykeion"}


@app.post("/natal-chart")
def natal_chart(data: BirthData):
    """Calculate a full natal chart from birth data."""
    try:
        chart = calculate_natal_chart(
            name=data.name,
            year=data.year,
            month=data.month,
            day=data.day,
            hour=data.hour or 12,
            minute=data.minute or 0,
            lat=data.lat,
            lng=data.lng,
            tz=data.tz or "UTC",
            birth_time_known=(data.birth_time_known if data.birth_time_known is not None
                              else ("hour" in data.model_fields_set and data.hour is not None)),
        )
        return {"status": "ok", "chart": chart}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/daily-transits")
def daily_transits(data: TransitRequest):
    """Calculate today's transits relative to a natal chart."""
    try:
        target_date = data.date or date.today().isoformat()
        transits = calculate_daily_transits(data.natal_chart, target_date)
        return {"status": "ok", "transits": transits}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class YearlyRequest(BaseModel):
    natal_chart: dict
    year: int
    tz: Optional[str] = None  # local tz for day boundaries; defaults to natal tz
    birth_time_known: Optional[bool] = None  # override chart flag


class DayScoresRequest(YearlyRequest):
    include_days: bool = True


class PairRequest(BaseModel):
    chart_a: dict
    chart_b: dict
    year: int
    tz: Optional[str] = None
    birth_time_known_a: Optional[bool] = None
    birth_time_known_b: Optional[bool] = None


@app.post("/yearly-transits")
def yearly_transits(data: YearlyRequest):
    """Slow-planet transits, eclipses on natal points, retrogrades, ingresses for a year."""
    try:
        res = calculate_yearly_transits(data.natal_chart, data.year, data.tz, data.birth_time_known)
        return {"status": "ok", **res}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/day-scores")
def day_scores(data: DayScoresRequest):
    """Daily scores (-10..10) with area sub-scores, monthly summaries, best month."""
    try:
        res = calculate_day_scores(data.natal_chart, data.year, data.tz,
                                   data.birth_time_known, data.include_days)
        return {"status": "ok", **res}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/pair-connections")
def pair_connections(data: PairRequest):
    """Simple synastry (non-romantic topics) + periods in the year when transits activate it."""
    try:
        res = calculate_pair_connections(data.chart_a, data.chart_b, data.year, data.tz,
                                         data.birth_time_known_a, data.birth_time_known_b)
        return {"status": "ok", **res}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/current-sky")
def current_sky():
    """Get current planetary positions and moon phase (same for all users)."""
    try:
        sky = get_current_sky()
        return {"status": "ok", "sky": sky}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class SkyPeriodRequest(BaseModel):
    start: str  # ISO date, first local day
    end: str    # ISO date, last local day (inclusive)
    tz: str = "UTC"


@app.post("/sky-period")
def sky_period(data: SkyPeriodRequest):
    """Planet signs, Moon sign per day and dated events for a period (the same for everyone)."""
    try:
        return {"status": "ok", "sky": calculate_sky_period(data.start, data.end, data.tz)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
