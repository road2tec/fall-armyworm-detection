# Fall Armyworm (Lashkari Ali) Watch - MERN + Python

- `client/` React (Vite) + Bootstrap 5 + Chart.js, English/Marathi
- `server/` Express + MongoDB (Mongoose), JWT auth, PDF reports (Devanagari via Nirmala UI), daily scheduled reassessment
- `ml_service/` FastAPI: YOLOv8 detection, Open-Meteo weather, rule-based suitability index
- `models/detection/` SambaGuard-v2 YOLOv8s weights (Apache-2.0, upstream), ONNX, model card
- `documentation/DATA_BLOCKERS.md` honest status of data/model gaps

## Run (Windows)
Requires Python 3.10, Node 18+, MongoDB running locally.

    start_project.bat

Or manually:

    pip install -r requirements.txt
    cd ml_service && python -m uvicorn main:app --port 8001
    cd server && npm install && copy .env.example .env && node index.js     (http://localhost:5000)
    cd client && npm install && npm run build                               (dev: npm run dev, port 5173)

## After cloning
The model weights are not stored in git. `start_project.bat` downloads them on first run, or run
`python scripts/download_model.py` yourself (needs `huggingface_hub`, installed with `ultralytics` or via pip).

## Themes, tests and demo
- Five switchable themes: see `documentation/THEMES.md`.
- `cd server && npm test` (API) and `cd client && npm test` (themes); `npm run e2e` for the browser checks.
- Demo video and student handout: `node client/e2e/record-demo.mjs`, then `node client/e2e/make-guide.mjs` (output in `documentation/demo/`).

## Admin account
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` before first start; the account is created automatically. Change the default password.

## Important limitations
- Detector is a third-party model; its published mAP50 is 0.347 (larva 0.726). It is below the project targets and not independently tested here.
- No trained seven-day ML predictor: no verified infestation dataset exists. The outlook is a rule-based suitability index, labelled as such.
- Leaf damage percentage is unavailable (no segmentation model).
- Email/SMS/WhatsApp delivery is not implemented; alerts are in-app and browser notifications.
