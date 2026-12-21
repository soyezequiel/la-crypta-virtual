@echo off
cd /d "%~dp0..\.." || exit /b 1
echo Este modo comparte el recorrido y el muro con quien tenga el enlace temporal.
echo Cerra esta ventana para dejar de compartir.
node launch.mjs --internet --open
if errorlevel 1 pause
