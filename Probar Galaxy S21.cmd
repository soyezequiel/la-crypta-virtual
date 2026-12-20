@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1
set "CRYPTA_PORT=5210"
echo Deja esta ventana abierta mientras probas el recorrido.
node launch.mjs
if errorlevel 1 pause
