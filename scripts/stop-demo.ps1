[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$RuntimeRoot = Join-Path $ProjectRoot '.demo-runtime'
$StatePath = Join-Path $RuntimeRoot 'demo-processes.json'

function Get-ListenerProcessIds([int]$Port) {
    $netstat = Join-Path $env:SystemRoot 'System32\netstat.exe'
    $pattern = "^\s*TCP\s+\S+:$Port\s+\S+\s+LISTENING\s+(\d+)\s*$"
    $matches = @(& $netstat -ano -p tcp | Select-String -Pattern $pattern)
    return @($matches | ForEach-Object { [int]$_.Matches[0].Groups[1].Value } | Sort-Object -Unique)
}

if (-not (Test-Path $StatePath -PathType Leaf)) {
    Write-Host 'No ReviewRisk demo process state was found. No processes were stopped.' -ForegroundColor Yellow
    return
}

$state = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
$expected = @(
    @{ Id=[int]$state.FrontendPid; Path=[string]$state.NodeExecutable; Started=$state.FrontendProcessStarted; Label='Vite frontend' },
    @{ Id=[int]$state.BackendPid; Path=[string]$state.PythonExecutable; Started=$state.BackendProcessStarted; Label='FastAPI backend' }
)
$failed = $false
foreach ($item in $expected) {
    $proc = Get-Process -Id $item.Id -ErrorAction SilentlyContinue
    if (-not $proc) {
        Write-Host "$($item.Label) PID $($item.Id) has already exited."
        continue
    }
    if ($item.Started -is [datetime]) {
        $recordedStart = $item.Started.ToUniversalTime()
    } else {
        $recordedStart = [datetime]::Parse(
            [string]$item.Started,
            [System.Globalization.CultureInfo]::InvariantCulture,
            [System.Globalization.DateTimeStyles]::RoundtripKind
        ).ToUniversalTime()
    }
    $actualStart = $proc.StartTime.ToUniversalTime()
    if ($proc.Path -ne $item.Path -or [math]::Abs(($actualStart - $recordedStart).TotalSeconds) -gt 2) {
        Write-Host "Refusing to stop PID $($item.Id): executable path or start time does not match the recorded demo process." -ForegroundColor Red
        $failed = $true
        continue
    }
    Stop-Process -Id $item.Id -ErrorAction Stop
    $deadline = (Get-Date).AddSeconds(10)
    while ((Get-Date) -lt $deadline -and (Get-Process -Id $item.Id -ErrorAction SilentlyContinue)) { Start-Sleep -Milliseconds 200 }
    if (Get-Process -Id $item.Id -ErrorAction SilentlyContinue) {
        Write-Host "$($item.Label) PID $($item.Id) did not exit in time. It was not force-terminated." -ForegroundColor Red
        $failed = $true
    } else {
        Write-Host "Stopped $($item.Label), PID $($item.Id)."
    }
}

if (-not $failed) {
    Remove-Item -LiteralPath $StatePath -Force
    Write-Host "Demo servers stopped. The temporary database and logs were preserved under $RuntimeRoot."
} else {
    throw "One or more recorded processes were not stopped. Inspect $StatePath and verify process ownership manually."
}
