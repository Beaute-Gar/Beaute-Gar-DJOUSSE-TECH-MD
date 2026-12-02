$ErrorActionPreference = 'Stop'

# Reapplique le pont FFmpegKit natif dans node_modules/capacitor-nodejs.
# A executer apres une reinstallation de capacitor-nodejs (npm install / scripts/01-installer.ps1).
# Les fichiers sources de reference sont dans native-overrides/.

$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'native-overrides'

if (-not (Test-Path $source)) {
    throw "Dossier introuvable : $source"
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$files = Get-ChildItem -Path $source -Recurse -File

foreach ($file in $files) {
    $relative = $file.FullName.Substring($source.Length + 1)
    $destination = Join-Path $root $relative
    $directory = Split-Path -Parent $destination

    if (-not (Test-Path $directory)) {
        New-Item -ItemType Directory -Force -Path $directory | Out-Null
    }

    if (Test-Path $destination) {
        Copy-Item -LiteralPath $destination -Destination ($destination + '.bak-' + $stamp) -Force
    }

    Copy-Item -LiteralPath $file.FullName -Destination $destination -Force
    Write-Output ('OK ' + $relative)
}

Write-Output 'PONT_FFMPEGKIT_REAPPLIQUE'
