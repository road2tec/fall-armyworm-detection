@echo off
setlocal
cd /d "%~dp0"
echo [1/4] Checking MongoDB service...
sc query MongoDB | find "RUNNING" >nul || net start MongoDB
echo [2/4] Installing dependencies (first run only)...
if not exist server\node_modules (pushd server & call npm install & popd)
if not exist client\node_modules (pushd client & call npm install & popd)
python -m pip install -q -r requirements.txt
if not exist models\detection\faw_yolov8s_v2.pt python scripts\download_model.py
echo [3/4] Building client...
if not exist client\dist (pushd client & call npm run build & popd)
if not exist server\.env copy server\.env.example server\.env
echo [4/4] Starting ML service (8001) and web app (5000)...
start "FAW ML service" cmd /k "cd /d %~dp0ml_service && python -m uvicorn main:app --port 8001"
start "FAW web app" cmd /k "cd /d %~dp0server && node index.js"
timeout /t 12 >nul
start http://localhost:5000
