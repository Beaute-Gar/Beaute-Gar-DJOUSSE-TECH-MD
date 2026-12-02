Add-Type -AssemblyName "System.IO.Compression"
Add-Type -AssemblyName "System.IO.Compression.FileSystem"

$apkPath = "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\DJOUSSE-TECH-MD-debug.apk"
Write-Host "Ouverture APK pour nettoyage META-INF..."
$zip = [System.IO.Compression.ZipFile]::Open($apkPath, [System.IO.Compression.ZipArchiveMode]::Update)

$toDelete = @()
foreach ($entry in $zip.Entries) {
    if ($entry.FullName.StartsWith("META-INF/")) {
        $toDelete += $entry
    }
}

foreach ($e in $toDelete) {
    $e.Delete()
}
$zip.Dispose()
Write-Host "META-INF nettoye avec succes ($($toDelete.Count) entrees supprimees) !" -ForegroundColor Green
