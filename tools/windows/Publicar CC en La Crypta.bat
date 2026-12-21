@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
title Publicar La Crypta en el sitio original

echo.
echo Publicacion de La Crypta Recorrido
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

if not exist "work\publish-cc.mjs" (
  echo No encuentro el publicador de La Crypta.
  echo Se esperaba work\publish-cc.mjs en CryptaWeb.
  set "PUBLISH_EXIT=1"
  goto finish
)

node "work\publish-cc.mjs"
set "PUBLISH_EXIT=%ERRORLEVEL%"

:finish
if "%PUBLISH_EXIT%"=="0" (
  echo.
  echo Publicacion verificada en el sitio original.
) else (
  echo.
  echo No se publico el sitio.
  echo Si Sites no esta conectado en esta cuenta, cambia a la cuenta correcta
  echo en Codex y vuelve a ejecutar este BAT.
)
echo.
pause
exit /b %PUBLISH_EXIT%
