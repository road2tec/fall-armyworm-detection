import time

import requests

_cache = {}
TTL = 1800
URL = "https://api.open-meteo.com/v1/forecast"


def forecast(lat, lon):
    key = (round(lat, 2), round(lon, 2))
    hit = _cache.get(key)
    if hit and time.time() - hit["t"] < TTL:
        return {**hit["d"], "cached": True}
    params = {
        "latitude": lat, "longitude": lon, "timezone": "auto", "forecast_days": 7,
        "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,"
                 "precipitation_probability_max,relative_humidity_2m_mean",
    }
    last = None
    for i in range(3):
        try:
            r = requests.get(URL, params=params, timeout=8)
            r.raise_for_status()
            d = r.json()
            d["source"] = "Open-Meteo"
            d["fetched_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            _cache[key] = {"t": time.time(), "d": d}
            return {**d, "cached": False}
        except Exception as e:
            last = e
            time.sleep(0.5 * (i + 1))
    if hit:  # stale cache, clearly flagged
        return {**hit["d"], "cached": True, "stale": True}
    raise RuntimeError(f"weather_unavailable: {last}")
