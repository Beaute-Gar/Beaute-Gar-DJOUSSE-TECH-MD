Add-Type -AssemblyName "System.IO.Compression"
Add-Type -AssemblyName "System.IO.Compression.FileSystem"

$apkPath = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\DJOUSSE-TECH-MD-debug.apk"
$alignedPath = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\DJOUSSE-TECH-MD-aligned.apk"

$files = @(
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\src\lib\promo.js"; entry = "assets/public/nodejs/src/lib/promo.js" },
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\src\commandes\08-recherche\promo.js"; entry = "assets/public/nodejs/src/commandes/08-recherche/promo.js" },
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\src\groupe\modenuit.js"; entry = "assets/public/nodejs/src/groupe/modenuit.js" },
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\src\commandes\04-sticker-media\viewonce.js"; entry = "assets/public/nodejs/src/commandes/04-sticker-media/viewonce.js" },
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\src\commandes\01-general\profil.js"; entry = "assets/public/nodejs/src/commandes/01-general/profil.js" },
    @{ local = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\www\nodejs\lib\ffmpeg-wrapper.js"; entry = "assets/public/nodejs/lib/ffmpeg-wrapper.js" }
)

Write-Host "1. Injection des fichiers corriges dans l'APK..."
$archive = [System.IO.Compression.ZipFile]::Open($apkPath, [System.IO.Compression.ZipArchiveMode]::Update)

foreach ($item in $files) {
    $e = $archive.GetEntry($item.entry)
    if ($e) { $e.Delete() }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $item.local, $item.entry)
    Write-Host "  -> Injecte : $($item.entry)"
}

$toDel = @()
foreach ($e in $archive.Entries) {
    if ($e.FullName.StartsWith("META-INF/")) { $toDel += $e }
}
foreach ($e in $toDel) { $e.Delete() }
$archive.Dispose()
Write-Host "Fichiers injectes et META-INF nettoye."

Write-Host "2. Zipalign..."
if (Test-Path $alignedPath) { Remove-Item $alignedPath -Force }
& "C:\Users\Djousse Uriel\AppData\Local\Android\Sdk\build-tools\34.0.0\zipalign.exe" -p -f 4 $apkPath $alignedPath

Write-Host "3. Signature avec apksigner..."
& "C:\Users\Djousse Uriel\AppData\Local\Android\Sdk\build-tools\34.0.0\apksigner.bat" sign --ks "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\keystore\debug_auto.jks" --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey $alignedPath

Write-Host "APK pret a installer !" -ForegroundColor Green
