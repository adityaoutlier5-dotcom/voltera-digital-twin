param([switch]$NoBrowser, [switch]$Check)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$python = Join-Path $projectRoot '.venv\Scripts\python.exe'
$lock = Join-Path $projectRoot 'requirements-lock.txt'
$stamp = Join-Path $projectRoot '.venv\voltera-lock.sha256'
$sha = [System.Security.Cryptography.SHA256]::Create()
try { $hash = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($lock))) }
finally { $sha.Dispose() }

function Test-VolteraPython {
    param([string]$Command, [string[]]$Options = @())
    if (-not (Get-Command $Command -ErrorAction SilentlyContinue)) { return $false }
    try { & $Command @Options -c "import sys; sys.exit(0 if sys.version_info[:2] == (3,12) and sys.maxsize > 2**32 else 1)" 2>$null } catch { return $false }
    return ($LASTEXITCODE -eq 0)
}

if (-not (Test-VolteraPython $python)) {
    if (Test-Path -LiteralPath $python) {
        throw 'This virtual environment is not usable with Python 3.12 x64. Extract the ZIP into a new folder and start there.'
    }
    Write-Host 'Creating Python 3.12 environment for this copy...'
    if ($env:VOLTERA_PYTHON) {
        if (-not (Test-VolteraPython $env:VOLTERA_PYTHON)) {
            throw 'VOLTERA_PYTHON must point to a working 64-bit Python 3.12 executable.'
        }
        & $env:VOLTERA_PYTHON -m venv .venv
    } elseif (Test-VolteraPython 'py.exe' @('-3.12')) {
        & py.exe -3.12 -m venv .venv
    } elseif (Test-VolteraPython 'python.exe') {
        & python.exe -m venv .venv
    } else {
        throw 'Install Python 3.12 (64-bit) with the Python launcher from python.org or set VOLTERA_PYTHON to its full executable path, then run START_VOLTERA.bat again.'
    }
    if ($LASTEXITCODE -ne 0) { throw 'Could not create .venv. Extract the ZIP to a writable folder.' }
}

& $python scripts\launch.py --check
if ($LASTEXITCODE -ne 0) {
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
        throw 'Download a fresh ZIP including frontend/dist, or install Node.js 22.12+ to rebuild modified sources.'
    }
    Write-Host 'Updating dashboard from this folder...'
    & npm.cmd --prefix frontend ci
    if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency setup failed.' }
    & npm.cmd --prefix frontend run build
    if ($LASTEXITCODE -ne 0) { throw 'Dashboard rebuild failed.' }
}

if (-not (Test-Path -LiteralPath $stamp) -or (Get-Content -LiteralPath $stamp -Raw).Trim() -ne $hash) {
    Write-Host 'Checking local packages. The first installation needs internet and can take several minutes.'
    & $python -m pip install --disable-pip-version-check --only-binary=:all: -r requirements-lock.txt
    if ($LASTEXITCODE -ne 0) { throw 'Python dependency installation failed. Check internet access and retry.' }
    & $python -m pip check
    if ($LASTEXITCODE -ne 0) { throw 'Python dependencies are inconsistent.' }
    Set-Content -LiteralPath $stamp -Value $hash -Encoding ASCII
}
if ($Check) { Write-Host 'VOLTERA setup verified.'; exit 0 }
$options = @()
if ($NoBrowser) { $options += '--no-browser' }
& $python scripts\launch.py @options
exit $LASTEXITCODE
