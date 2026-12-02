"""ENVIRONMENTAL SUITABILITY (fallback) - rule based, NOT a trained model, NOT a calibrated probability.

Used only because no labelled, public infestation dataset was available
(see documentation/DATA_BLOCKERS.md). Kept separate from any future trained ML engine.
"""
import config as C


def gdd(tmax, tmin, base=None):
    base = C.GDD_BASE_C if base is None else base
    return max(0.0, (tmax + tmin) / 2 - base)


def suitability(daily, crop_stage):
    tmax = daily["temperature_2m_max"]
    tmin = daily["temperature_2m_min"]
    rh = [x for x in daily["relative_humidity_2m_mean"] if x is not None]
    rain = daily["precipitation_sum"]
    n = len(tmax)
    if n < 7 or not rh:
        return {"level": "unknown", "reason": "insufficient_weather", "probability": None}
    avg_t = sum((a + b) / 2 for a, b in zip(tmax, tmin)) / n
    avg_rh = sum(rh) / len(rh)
    total_rain = sum(x or 0 for x in rain)
    score, factors = 0, []
    if 22 <= avg_t <= 32:
        score += 2
        factors.append("temperature_favourable")
    elif 18 <= avg_t < 22 or 32 < avg_t <= 35:
        score += 1
        factors.append("temperature_marginal")
    if 55 <= avg_rh <= 85:
        score += 1
        factors.append("humidity_favourable")
    if total_rain > 60:
        score -= 1
        factors.append("heavy_rain_suppresses")
    if crop_stage in ("seedling", "vegetative", "whorl"):
        score += 2
        factors.append("susceptible_crop_stage")
    level = "high" if score >= 5 else "medium" if score >= 3 else "low"
    return {
        "level": level, "score": score, "factors": factors,
        "kind": "environmental_suitability_fallback",
        "avg_temp_c": round(avg_t, 1), "avg_rh": round(avg_rh, 1), "total_rain_mm": round(total_rain, 1),
        "weekly_gdd": round(sum(gdd(a, b) for a, b in zip(tmax, tmin)), 1), "gdd_base_c": C.GDD_BASE_C,
        "probability": None,
        "disclaimer": "Rule-based suitability index; not a validated infestation probability.",
    }
