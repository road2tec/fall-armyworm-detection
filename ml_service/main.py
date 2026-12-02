from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile

import config as C
from services import detector, risk, weather

app = FastAPI(title="FAW ML Service")


@app.on_event("startup")
def warm():
    detector.model()  # load once at startup


@app.get("/health")
def health():
    return {"status": "ok", "model": C.MODEL_VERSION, "model_loaded": detector._model is not None}


@app.post("/detect")
async def detect(image: UploadFile = File(...), conf: float | None = Form(None)):
    if Path(image.filename or "").suffix.lower() not in C.ALLOWED_EXT:
        raise HTTPException(415, "unsupported_file_type")
    raw = await image.read()
    if len(raw) > C.MAX_BYTES:
        raise HTTPException(413, "file_too_large")
    try:
        return detector.detect(raw, conf=conf)
    except ValueError as e:
        raise HTTPException(422, str(e))


@app.get("/weather")
def get_weather(lat: float, lon: float):
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise HTTPException(422, "bad_coordinates")
    try:
        return weather.forecast(lat, lon)
    except RuntimeError as e:
        raise HTTPException(503, str(e))


@app.get("/risk/suitability")
def suitability(lat: float, lon: float, crop_stage: str = "vegetative"):
    try:
        w = weather.forecast(lat, lon)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    return {"weather_source": w["source"], "fetched_at": w["fetched_at"], **risk.suitability(w["daily"], crop_stage)}
