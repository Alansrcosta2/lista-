param(
  [string]$Serial = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Serial)) {
  Write-Error "Informe o serial do dispositivo: .\install-android.ps1 -Serial <serial> (liste os dispositivos com 'adb devices')."
  exit 1
}

Push-Location $PSScriptRoot

npm ci
npm run build

if (-not (Test-Path android)) { npx cap add android }
npx cap sync android

$androidDir = Join-Path $PSScriptRoot 'android'
Push-Location $androidDir

.\gradlew assembleDebug
$apk = Join-Path (Get-Location) 'app\build\outputs\apk\debug\app-debug.apk'
try { adb -s $Serial uninstall com.lista.mercado } catch {}
adb -s $Serial install -r $apk
adb -s $Serial shell am start -n com.lista.mercado/.MainActivity

Pop-Location
Pop-Location
