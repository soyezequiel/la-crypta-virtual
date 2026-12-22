@echo off
setlocal
cd /d "%~dp0"
call npm run build
if errorlevel 1 (
  pause
  exit /b 1
)
set "CRYPTA_PRIVATE=1"
node launch.mjs --open
if errorlevel 1 pause
