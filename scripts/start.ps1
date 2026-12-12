$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$url = 'http://127.0.0.1:8000'
try {
    $existing = Invoke-RestMethod "$url/api/status" -TimeoutSec 2
    if ($existing.snapshot.model -notlike 'PEM lumped*') { throw 'Port 8000 is used by another service.' }
} catch {
    if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) { throw 'Port 8000 is occupied. Stop that service before starting VOLTERA.' }
    $process = Start-Process -FilePath "$projectRoot\.venv\Scripts\python.exe" -ArgumentList '-m','uvicorn','backend.main:app','--host','127.0.0.1','--port','8000' -WorkingDirectory $projectRoot -WindowStyle Hidden -RedirectStandardOutput "$projectRoot\server.log" -RedirectStandardError "$projectRoot\server-error.log" -PassThru
    Set-Content -LiteralPath "$projectRoot\server.pid" -Value $process.Id
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Milliseconds 500
        try { $null = Invoke-RestMethod "$url/api/status" -TimeoutSec 1; $ready = $true; break } catch {}
    }
    if (-not $ready) { throw 'Server failed to start. Read server-error.log.' }
}
Start-Process $url
Write-Host "VOLTERA is running at $url. Server logs are in $projectRoot."
