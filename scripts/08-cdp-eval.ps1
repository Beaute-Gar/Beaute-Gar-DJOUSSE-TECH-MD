param(
    [Parameter(Mandatory = $true)][string]$Expression,
    [string]$WsUrl = ""
)

$ErrorActionPreference = "Stop"

if (-not $WsUrl) {
    $pages = Invoke-RestMethod -UseBasicParsing "http://127.0.0.1:9222/json"
    $WsUrl = ($pages | Where-Object { $_.type -eq "page" } | Select-Object -First 1).webSocketDebuggerUrl
}

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [System.Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$WsUrl, $ct).Wait()

$payload = @{
    id     = 1
    method = "Runtime.evaluate"
    params = @{
        expression    = $Expression
        returnByValue = $true
        awaitPromise  = $true
    }
} | ConvertTo-Json -Depth 6 -Compress

$bytes = [Text.Encoding]::UTF8.GetBytes($payload)
$ws.SendAsync((New-Object ArraySegment[byte] -ArgumentList @(,$bytes)), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $ct).Wait()

$buffer = New-Object byte[] 65536
$sb = New-Object Text.StringBuilder
while ($true) {
    $res = $ws.ReceiveAsync((New-Object ArraySegment[byte] -ArgumentList @(,$buffer)), $ct).Result
    [void]$sb.Append([Text.Encoding]::UTF8.GetString($buffer, 0, $res.Count))
    if ($res.EndOfMessage) { break }
}

$obj = $sb.ToString() | ConvertFrom-Json
if ($obj.result.exceptionDetails) {
    Write-Output ("EXCEPTION: " + ($obj.result.exceptionDetails | ConvertTo-Json -Depth 6 -Compress))
} else {
    $v = $obj.result.result.value
    if ($null -eq $v) { Write-Output ("" + $obj.result.result.description) } else { Write-Output ($v | ConvertTo-Json -Depth 6) }
}

$ws.Dispose()
