@echo off
setlocal
cd /d "%~dp0app"

where node >nul 2>nul || (echo Node.js 22 veya uzeri gerekli: https://nodejs.org & pause & exit /b 1)

if not exist node_modules (
  echo Bagimliliklar kuruluyor...
  call npm install || (echo Kurulum basarisiz & pause & exit /b 1)
)

start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:5173"
echo Butce Takip aciliyor: http://localhost:5173  (kapatmak icin bu pencereyi kapat)
call npm run dev
