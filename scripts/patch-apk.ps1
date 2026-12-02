Add-Type -AssemblyName "System.IO.Compression"
Add-Type -AssemblyName "System.IO.Compression.FileSystem"

$apkPath = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\android\app\build\outputs\apk\debug\app-debug.apk"
$fixedStylePath = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\android\app\src\main\assets\public\nodejs\src\config\style.js"

Write-Host "Ouverture de l'APK : $apkPath"
$archive = [System.IO.Compression.ZipFile]::Open($apkPath, [System.IO.Compression.ZipArchiveMode]::Update)

$entryName = "assets/public/nodejs/src/config/style.js"
$entry = $archive.GetEntry($entryName)
if ($entry) {
    Write-Host "Suppression de l'ancienne version dans l'APK..."
    $entry.Delete()
}

Write-Host "Ecriture du nouveau style.js sans regex Extended_Pictographic..."
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $fixedStylePath, $entryName)

$archive.Dispose()
Write-Host "PATCH TERMINE AVEC SUCCES !" -ForegroundColor Green
