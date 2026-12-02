import base64
import io
import time

import cv2
import numpy as np
from PIL import Image, ImageOps
from ultralytics import YOLO

import config as C

_model = None


def model():
    global _model
    if _model is None:
        _model = YOLO(str(C.MODEL_PATH))
    return _model


def load_image(raw: bytes):
    try:
        Image.open(io.BytesIO(raw)).verify()
        im = Image.open(io.BytesIO(raw))
    except Exception:
        raise ValueError("unsupported_or_corrupt_image")
    im = ImageOps.exif_transpose(im).convert("RGB")  # EXIF orientation fix
    return cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)


def quality(bgr):
    g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    blur = float(cv2.Laplacian(g, cv2.CV_64F).var())
    mean = float(g.mean())
    h, w = g.shape
    issues = []
    if blur < C.BLUR_MIN_LAPLACIAN_VAR:
        issues.append("blurry")
    if mean < 45:
        issues.append("too_dark")
    if mean > 220:
        issues.append("overexposed")
    if min(h, w) < 224:
        issues.append("low_resolution")
    # share of green-ish pixels: weak sanity check that vegetation is present
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    green = float(((hsv[..., 0] > 25) & (hsv[..., 0] < 95) & (hsv[..., 1] > 40)).mean())
    return {"ok": not issues, "issues": issues, "sharpness": round(blur, 1),
            "brightness": round(mean, 1), "width": w, "height": h,
            "vegetation_fraction": round(green, 3)}


def decide(dets, q):
    """Conservative decision logic. Absence of boxes is never reported as a healthy plant."""
    if not q["ok"] and not dets:
        return "image_quality_insufficient"
    if any(d["class"] == "fall armyworm larva" and d["confidence"] >= C.LARVA_CONF_CONFIRM for d in dets):
        return "faw_larva_detected"
    if any(d["class"] in ("fall armyworm frass", "fall armyworm egg") for d in dets):
        return "suspected_faw_infestation"
    if any(d["class"] == "fall armyworm larval damage" for d in dets):
        return "leaf_damage_cause_uncertain"
    if any(d["class"] == "fall armyworm larva" for d in dets):
        return "uncertain_more_photos_needed"
    if q["vegetation_fraction"] < 0.05:
        return "unsupported_image"
    return "no_visible_signs"  # "nothing found by this model", not proof of a healthy plant


def detect(raw: bytes, conf=None, iou=None):
    t0 = time.time()
    bgr = load_image(raw)
    q = quality(bgr)
    floor = conf or C.SUSPECT_CONF  # low floor so uncertain larvae stay visible; decision thresholds applied in decide()
    r = model().predict(bgr, imgsz=C.IMGSZ, conf=floor, iou=iou or C.IOU, verbose=False)[0]
    dets = [{"class": r.names[int(b.cls)], "confidence": round(float(b.conf), 3),
             "box_xyxy": [round(float(v), 1) for v in b.xyxy[0]]} for b in r.boxes]
    _, buf = cv2.imencode(".jpg", r.plot(), [cv2.IMWRITE_JPEG_QUALITY, 88])
    return {
        "verdict": decide(dets, q),
        "detections": dets,
        "larva_count": sum(d["class"] == "fall armyworm larva" and d["confidence"] >= C.LARVA_CONF_CONFIRM for d in dets),
        "frass_detected": any(d["class"] == "fall armyworm frass" for d in dets),
        "damage_detected": any(d["class"] == "fall armyworm larval damage" for d in dets),
        "quality": q,
        "model_version": C.MODEL_VERSION,
        "thresholds": {"floor": floor, "confirm_larva": C.LARVA_CONF_CONFIRM, "iou": iou or C.IOU},
        "damage_percentage": None,
        "damage_note": "Not available: no validated leaf segmentation model yet; boxes are not used to compute area.",
        "processing_ms": round((time.time() - t0) * 1000),
        "annotated_jpeg_b64": base64.b64encode(buf).decode(),
    }
