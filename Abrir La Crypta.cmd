@echo off
cd /d "%~dp0"
node tools/mp-lab.mjs --open
if errorlevel 1 pause
