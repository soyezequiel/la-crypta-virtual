@echo off
setlocal
cd /d "%~dp0"
set "CRYPTA_PRIVATE=1"
node launch.mjs --open --frasco
if errorlevel 1 pause
