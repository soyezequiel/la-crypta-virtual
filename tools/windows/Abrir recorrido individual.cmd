@echo off
cd /d "%~dp0..\.." || exit /b 1
node launch.mjs --open
if errorlevel 1 pause
