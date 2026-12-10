@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 24 or later from https://nodejs.org/
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
  echo Node.js 24 or later is required. Current version:
  node -v
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages...
  call npm install
  if errorlevel 1 goto :failed
)

if not exist .next\BUILD_ID (
  echo Building...
  call npm run build
  if errorlevel 1 goto :failed
)

echo Starting the server: http://localhost:3000/
start "" /min cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000/"
call npm start
if errorlevel 1 goto :failed
exit /b 0

:failed
echo.
echo Failed. See the messages above.
pause
exit /b 1
