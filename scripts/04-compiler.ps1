param([switch]$Release)
$ErrorActionPreference = 'Stop'
$Root = Split-Path $PSScriptRoot -Parent
$Desktop = [Environment]::GetFolderPath('Desktop')
Set-Location (Join-Path $Root 'android')

if (-not $Release) {
  .\gradlew.bat assembleDebug
  if ($LASTEXITCODE -ne 0) { throw "Compilation echouee" }
  $apkFound = Get-ChildItem (Join-Path $Root 'android\app\build\outputs\apk\debug\*.apk') | Select-Object -First 1
  if (-not $apkFound) { throw "APK Debug introuvable dans outputs/apk/debug" }
  $dst = Join-Path $Desktop 'DJOUSSE-TECH-MD-debug.apk'
  Copy-Item $apkFound.FullName $dst -Force
  Write-Host "APK debug : $dst" -ForegroundColor Green
  return
}

# ---- Release signe ----
.\gradlew.bat assembleRelease
if ($LASTEXITCODE -ne 0) { throw "Compilation release echouee" }
$unsignedFound = Get-ChildItem (Join-Path $Root 'android\app\build\outputs\apk\release\*.apk') | Select-Object -First 1
if (-not $unsignedFound) { throw "APK Release introuvable dans outputs/apk/release" }
$unsigned = $unsignedFound.FullName

$dstRel = Join-Path $Desktop 'DJOUSSE-TECH-MD.apk'
Copy-Item $unsigned $dstRel -Force
Write-Host "APK Release copie sur le Bureau : $dstRel" -ForegroundColor Green
