from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = ROOT / "models" / "detection" / "faw_yolov8s_v2.pt"
MODEL_VERSION = "SambaGuard-v2 (YOLOv8s, upstream ndunge23/SambaGuard-v2, Apache-2.0)"
CONF = 0.5  # project-presentation default; to be tuned on validation data
IOU = 0.45
IMGSZ = 640
# Prototype thresholds - NOT official agronomic thresholds
LARVA_CONF_CONFIRM = 0.5
SUSPECT_CONF = 0.25
BLUR_MIN_LAPLACIAN_VAR = 60.0
# Growing-degree-day base temperature: configurable ASSUMPTION, to be verified against ICAR/FAO literature
GDD_BASE_C = 13.0
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp"}
MAX_BYTES = 12 * 1024 * 1024
