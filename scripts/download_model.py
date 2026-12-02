"""Fetch the detector weights (not stored in git) from https://huggingface.co/ndunge23/SambaGuard-v2 (Apache-2.0)."""
import hashlib
import pathlib
import shutil

from huggingface_hub import hf_hub_download

SHA256 = "a16c7dc39313b10d7ee2b70939798375fbe33df5039fb75037420cd3bd9a3299"
dest = pathlib.Path(__file__).resolve().parent.parent / "models" / "detection" / "faw_yolov8s_v2.pt"
dest.parent.mkdir(parents=True, exist_ok=True)
cached = hf_hub_download("ndunge23/SambaGuard-v2", "weights/best.pt")
digest = hashlib.sha256(pathlib.Path(cached).read_bytes()).hexdigest()
if digest != SHA256:
    raise SystemExit(f"checksum mismatch ({digest}); not installing the file")
shutil.copyfile(cached, dest)
print("model saved to", dest)
