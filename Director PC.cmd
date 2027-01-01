@echo off
cd /d "%~dp0"
node tools\director\start.mjs --open --reuse
if errorlevel 1 pause
