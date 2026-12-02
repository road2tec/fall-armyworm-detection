"""Send every image in tests/images/ to the running ML service and save a summary (smoke test, not an accuracy evaluation)."""
import csv, pathlib, requests
root = pathlib.Path(__file__).resolve().parent.parent / "tests" / "images"
rows = []
for f in sorted(root.rglob("*")):
    if f.suffix.lower() not in (".jpg", ".jpeg", ".png"): continue
    r = requests.post("http://localhost:8001/detect", files={"image": (f.name, f.read_bytes(), "image/jpeg")}, timeout=60).json()
    dets = "; ".join(f"{d['class'].replace('fall armyworm ', '')} {d['confidence']:.2f}" for d in r.get("detections", []))
    rows.append([f.parent.name, f.name, r.get("verdict", r.get("detail")), dets])
    print(f"{f.parent.name:22} {f.name[:38]:38} {rows[-1][2]:30} {dets}")
with open(root / "results.csv", "w", newline="", encoding="utf-8") as out:
    csv.writer(out).writerows([["group", "file", "verdict", "detections"], *rows])
