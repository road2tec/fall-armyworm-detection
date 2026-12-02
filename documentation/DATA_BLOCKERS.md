# Data and model status (updated 2026-12-02)

## Detection
- Weights: `models/detection/faw_yolov8s_v2.pt` (+ ONNX), from https://huggingface.co/ndunge23/SambaGuard-v2 (Apache-2.0).
- Classes: egg, frass, larva, larval damage. No "healthy" class and no segmentation.
- Upstream validation (NOT our independent test): mAP50 0.347 overall; larva P 0.782 / R 0.716 / mAP50 0.726.
  This is BELOW the project targets (mAP50 >= 0.85, larva recall >= 0.90). Fine-tuning is required.
- Upstream training data: KaraAgro AI Maize, Harvard Dataverse doi:10.7910/DVN/CXUMDS (CC0). Use this for fine-tuning (Colab, GPU).
- Damage percentage: unavailable until a segmentation model is trained/validated.

## Prediction
- Paper doi:10.3389/fpls.2025.1636412 uses weekly pheromone-trap counts from one site (Hyderabad, 2019-2023).
  Data availability not confirmed; trap counts are moth activity, not leaf infestation.
- No labelled public infestation dataset acquired -> `ml_service/services/risk.py` is a rule-based
  environmental suitability index, labelled as fallback, with probability = null.
- GDD base temperature (13 C) is a configurable assumption pending literature verification.
