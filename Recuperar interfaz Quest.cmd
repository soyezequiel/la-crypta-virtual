@echo off
setlocal
chcp 65001 >nul
title Recuperar interfaz de las Quest
set "SOLO_COMPROBAR="
if /i "%~1"=="--comprobar" set "SOLO_COMPROBAR=1"
echo Buscando las Quest por USB o Wi-Fi...
powershell.exe -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; try {" ^
  "  $adb=$env:DIRECTOR_ADB;" ^
  "  if(!$adb){$adb=@(($env:LOCALAPPDATA+'\CryptaWeb\Director\platform-tools\adb.exe'), ($env:LOCALAPPDATA+'\Android\Sdk\platform-tools\adb.exe')) | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1};" ^
  "  if(!$adb){$adb=(Get-Command adb.exe -ErrorAction SilentlyContinue).Source};" ^
  "  if(!$adb){throw 'Falta ADB. Instalá Android SDK Platform Tools o indicá la ruta en DIRECTOR_ADB.'};" ^
  "  $devices=@(& $adb devices -l);" ^
  "  if($LASTEXITCODE){throw 'ADB no pudo consultar los dispositivos.'};" ^
  "  $quest=@($devices | Where-Object {$_ -match '^\S+\s+device\s+.*model:\S*Quest'} | ForEach-Object {($_ -split '\s+')[0]});" ^
  "  if(!$quest.Count){throw 'No hay Quest autorizadas. Despertá el visor, conectalo por USB y aceptá la depuración USB en las gafas.'};" ^
  "  $usb=@($quest | Where-Object {$_ -notmatch ':|_adb-tls-connect'});" ^
  "  if($usb.Count){$quest=$usb};" ^
  "  if($quest.Count -ne 1){throw 'Hay varios visores. Dejá conectado solo el que querés recuperar.'};" ^
  "  $target=$quest[0];" ^
  "  $intent=@('-a','android.intent.action.MAIN','-c','android.intent.category.HOME');" ^
  "  $activity=& $adb -s $target shell cmd package resolve-activity --brief @intent;" ^
  "  if($LASTEXITCODE -or !($activity -match 'com\.oculus\.vrshell/')){throw 'El visor no pudo localizar el inicio de Meta Quest.'};" ^
  "  if($env:SOLO_COMPROBAR){Write-Host 'Quest conectadas. Inicio de Meta disponible.'; exit 0};" ^
  "  $result=& $adb -s $target shell am start -W @intent;" ^
  "  if($LASTEXITCODE -or !($result -match 'Status:\s*ok')){throw 'El visor no confirmó la apertura del inicio. Revisá la conexión y volvé a intentar.'};" ^
  "  Write-Host 'Listo. El visor aceptó abrir Inicio. Ponete las Quest y comprobá el menú.';" ^
  "} catch {Write-Host $_.Exception.Message; exit 1}"
set "result=%errorlevel%"
if not defined SOLO_COMPROBAR pause
exit /b %result%
