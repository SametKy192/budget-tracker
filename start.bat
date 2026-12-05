@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul || (echo Node.js 22.5+ gerekli / required: https://nodejs.org & pause & exit /b 1)

if not exist server\node_modules (
  echo [1/2] Server bagimliliklari kuruluyor...
  pushd server & call npm install & popd
)
if not exist client\node_modules (
  echo [2/2] Client bagimliliklari kuruluyor...
  pushd client & call npm install & popd
)

start "Budget API" cmd /k "cd /d %~dp0server && npm run dev"
start "Budget Web" cmd /k "cd /d %~dp0client && npm run dev"

timeout /t 4 /nobreak >nul
start http://localhost:5173
echo Uygulama aciliyor: http://localhost:5173
echo Kapatmak icin acilan iki pencereyi kapat.
