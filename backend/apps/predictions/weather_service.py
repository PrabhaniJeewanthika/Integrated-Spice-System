"""
weather_service.py — Live weather data for Sri Lanka demand predictions.

Uses OpenWeatherMap free API (1,000 calls/day).
Reference location: Colombo, Sri Lanka (6.9271°N, 79.8612°E)

Three data sources depending on how far ahead the target month is:
  - Current month       : live current weather API
  - Next 1–5 days       : 5-day forecast API (3-hour intervals averaged)
  - Future months       : Sri Lanka climate normals (long-term monthly averages)

Set WEATHER_API_KEY in backend/.env to enable.
Falls back to climate normals silently if API is unavailable.
"""

import logging
from datetime import date, datetime
from urllib import request as urllib_request
import json

from django.conf import settings

logger = logging.getLogger(__name__)

# Colombo, Sri Lanka
_LAT = 6.9271
_LON = 79.8612

# Sri Lanka monthly climate normals (Colombo averages)
# Source: historical averages for the western coastal zone
_CLIMATE_NORMALS = {
    #  month: (avg_temp_C, avg_rainfall_mm)
    1:  (27.2, 62),
    2:  (27.7, 65),
    3:  (28.5, 112),
    4:  (28.9, 231),   # inter-monsoon peak
    5:  (28.6, 352),   # southwest monsoon begins
    6:  (27.7, 192),
    7:  (27.3, 128),
    8:  (27.4, 109),
    9:  (27.5, 157),
    10: (27.3, 348),   # northeast monsoon
    11: (27.0, 315),   # Deepavali month — wet
    12: (27.0, 152),
}


def _api_key() -> str:
    return getattr(settings, "WEATHER_API_KEY", "")


def _fetch_json(url: str) -> dict | None:
    try:
        with urllib_request.urlopen(url, timeout=8) as resp:
            return json.loads(resp.read().decode())
    except Exception as exc:
        logger.warning("Weather API request failed: %s", exc)
        return None


def get_current_weather(lat: float | None = None, lon: float | None = None) -> dict:
    """Fetch live current weather for given coordinates (defaults to Colombo)."""
    key = _api_key()
    if not key:
        return {"temperature": _CLIMATE_NORMALS[date.today().month][0], "rainfall": 0.0, "location": "Colombo"}

    query_lat = lat if lat is not None else _LAT
    query_lon = lon if lon is not None else _LON

    url = (
        f"https://api.openweathermap.org/data/2.5/weather"
        f"?lat={query_lat}&lon={query_lon}&appid={key}&units=metric"
    )
    data = _fetch_json(url)
    if not data:
        return {"temperature": _CLIMATE_NORMALS[date.today().month][0], "rainfall": 0.0, "location": "Colombo"}

    temp     = data.get("main", {}).get("temp", _CLIMATE_NORMALS[date.today().month][0])
    # 1-hour live rain cannot accurately predict monthly rainfall.
    # Fall back to the climate normal for the current month.
    rainfall = float(_CLIMATE_NORMALS[date.today().month][1])
    location = data.get("name", "Unknown Location")

    return {"temperature": round(temp, 1), "rainfall": round(rainfall, 1), "location": location}


def get_forecast_weather() -> dict:
    """
    Fetch 5-day/3-hour forecast and return averaged temperature and
    estimated monthly rainfall for the coming days.
    """
    key = _api_key()
    if not key:
        return _climate_for_month(date.today().month)

    url = (
        f"https://api.openweathermap.org/data/2.5/forecast"
        f"?lat={_LAT}&lon={_LON}&appid={key}&units=metric&cnt=40"
    )
    data = _fetch_json(url)
    if not data or "list" not in data:
        return _climate_for_month(date.today().month)

    temps    = [item["main"]["temp"] for item in data["list"]]
    rains    = [item.get("rain", {}).get("3h", 0) for item in data["list"]]

    avg_temp     = sum(temps) / len(temps) if temps else _CLIMATE_NORMALS[date.today().month][0]
    total_rain_3h = sum(rains)
    # Scale 5-day rainfall to monthly estimate
    monthly_rain = total_rain_3h * (30 / 5)

    return {
        "temperature": round(avg_temp, 1),
        "rainfall":    round(monthly_rain, 1),
    }


def _climate_for_month(month: int) -> dict:
    """Return Sri Lanka long-term climate normals for a given month."""
    temp, rain = _CLIMATE_NORMALS.get(month, (27.5, 150))
    return {"temperature": float(temp), "rainfall": float(rain)}


def get_weather_for_prediction(year: int, month: int) -> dict:
    """
    Return weather features (temperature, rainfall) for a target month.

    Logic:
      - Same year+month as today  → live current weather
      - Within next 5 days        → 5-day forecast average
      - Any other future month    → Sri Lanka climate normals
      - Past months               → Sri Lanka climate normals

    Returns:
        {"temperature": float, "rainfall": float}
    """
    key = _api_key()
    today = date.today()

    # Past data or no API key → climate normals
    target = date(year, month, 1)
    if not key or target < date(today.year, today.month, 1):
        result = _climate_for_month(month)
        logger.debug("Weather [normals] %d-%02d: %.1f°C  %.1f mm",
                     year, month, result["temperature"], result["rainfall"])
        return result

    # Current month → live current weather
    if year == today.year and month == today.month:
        result = get_current_weather()
        logger.info("Weather [live] %d-%02d: %.1f°C  %.1f mm",
                    year, month, result["temperature"], result["rainfall"])
        return result

    # Next month within forecast window → 5-day forecast
    months_ahead = (year - today.year) * 12 + (month - today.month)
    if months_ahead == 1:
        result = get_forecast_weather()
        logger.info("Weather [forecast] %d-%02d: %.1f°C  %.1f mm",
                    year, month, result["temperature"], result["rainfall"])
        return result

    # Distant future → climate normals for that month
    result = _climate_for_month(month)
    logger.debug("Weather [normals] %d-%02d: %.1f°C  %.1f mm",
                 year, month, result["temperature"], result["rainfall"])
    return result
