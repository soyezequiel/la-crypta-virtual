@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
title Publicar La Crypta optimizada para celulares

echo.
echo Publicacion de La Crypta optimizada para celulares
echo Sitio de destino: la-crypta-recorrido.nativegrackle128.chatgpt.site
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo No encuentro Node.js en el PATH.
  echo Instala Node.js 24 y vuelve a ejecutar este archivo.
  set "PUBLISH_EXIT=1"
  goto finish
)

if not defined CODEX_APP_RUNTIME_CLI_PATH (
  for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$p=Get-AppxPackage -Name OpenAI.Codex; if($p){Join-Path $p.InstallLocation 'app\resources\codex.exe'}"`) do set "CODEX_APP_RUNTIME_CLI_PATH=%%P"
)

if not defined CODEX_APP_RUNTIME_CLI_PATH (
  echo No encuentro Codex instalado. Ejecuta este BAT en la PC con la cuenta de Codex conectada a Sites.
  set "PUBLISH_EXIT=1"
  goto finish
)

if not exist "work\publish-mobile.mjs" (
  echo No encuentro el publicador de la version movil.
  echo Se esperaba work\publish-mobile.mjs en CryptaWeb.
  set "PUBLISH_EXIT=1"
  goto finish
)

node "work\publish-mobile.mjs"
set "PUBLISH_EXIT=%ERRORLEVEL%"

:finish
if "%PUBLISH_EXIT%"=="0" (
  echo.
  echo Publicacion movil verificada en el sitio original.
) else (
  echo.
  echo No se publico el sitio.
)
echo.
pause
exit /b %PUBLISH_EXIT%
