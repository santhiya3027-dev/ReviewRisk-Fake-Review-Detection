[CmdletBinding()]
param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 8080,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$FrontendRoot = Join-Path $ProjectRoot 'frontend'
$Python = Join-Path $ProjectRoot '.venv\Scripts\python.exe'
$Node = (Get-Command node.exe -ErrorAction Stop).Source
$NpmCmd = (Get-Command npm.cmd -ErrorAction Stop).Source
$RuntimeRoot = Join-Path $ProjectRoot '.demo-runtime'
$StatePath = Join-Path $RuntimeRoot 'demo-processes.json'
$ApiUrl = "http://127.0.0.1:$BackendPort"
$WebUrl = "http://127.0.0.1:$FrontendPort"

function Get-ListenerProcessIds([int]$Port) {
    $netstat = Join-Path $env:SystemRoot 'System32\netstat.exe'
    $pattern = "^\s*TCP\s+\S+:$Port\s+\S+\s+LISTENING\s+(\d+)\s*$"
    $matches = @(& $netstat -ano -p tcp | Select-String -Pattern $pattern)
    return @($matches | ForEach-Object { [int]$_.Matches[0].Groups[1].Value } | Sort-Object -Unique)
}

function Assert-PortFree([int]$Port) {
    $listeners = @(Get-ListenerProcessIds $Port)
    if ($listeners.Count -gt 0) {
        foreach ($listenerPid in $listeners) {
            $process = Get-Process -Id $listenerPid -ErrorAction SilentlyContinue
            $name = if ($process) { $process.ProcessName } else { 'unknown process' }
            Write-Host "Port $Port is occupied by PID $listenerPid ($name)." -ForegroundColor Yellow
        }
        throw "Port $Port is busy. Stop the identified ReviewRisk process if appropriate, or rerun with -BackendPort/-FrontendPort using free ports. No process was terminated."
    }
}

function Wait-HttpReady([string]$Url, [int]$ProcessId, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (-not (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)) {
            throw "Demo process $ProcessId exited before $Url became ready. Check logs in $RuntimeRoot."
        }
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200) { return }
        } catch { Start-Sleep -Milliseconds 500 }
        Start-Sleep -Milliseconds 250
    }
    throw "Timed out waiting for $Url. Check logs in $RuntimeRoot."
}

if (-not (Test-Path $Python -PathType Leaf)) { throw "Existing virtual environment not found: $Python. Run the one-time setup in the demo runbook." }
if (-not (Test-Path (Join-Path $FrontendRoot 'node_modules\vite\bin\vite.js') -PathType Leaf)) { throw 'Frontend dependencies are missing. Run npm ci in frontend first.' }
if (-not (Test-Path (Join-Path $ProjectRoot 'models\baselines\tfidf_linear_svm_calibrated.joblib') -PathType Leaf) -or
    -not (Test-Path (Join-Path $ProjectRoot 'models\baselines\tfidf_vectorizer.joblib') -PathType Leaf)) {
    throw 'Serving Linear SVM or TF-IDF artifact is missing.'
}
if (Test-Path (Join-Path $ProjectRoot 'models\fake_review_bert\model.safetensors') -PathType Leaf) {
    $weights = Get-Item (Join-Path $ProjectRoot 'models\fake_review_bert\model.safetensors')
    if ($weights.Length -lt 1000000) { throw 'DistilBERT weights look incomplete; refusing to start.' }
}
Assert-PortFree $BackendPort
Assert-PortFree $FrontendPort
New-Item -ItemType Directory -Force -Path $RuntimeRoot | Out-Null
if (Test-Path $StatePath) {
    $previousState = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    $backendStillListening = @(Get-ListenerProcessIds ([int]$previousState.BackendPort)) -contains [int]$previousState.BackendPid
    $frontendStillListening = @(Get-ListenerProcessIds ([int]$previousState.FrontendPort)) -contains [int]$previousState.FrontendPid
    if ($backendStillListening -or $frontendStillListening) {
        throw "A recorded ReviewRisk demo server is still listening. Inspect $StatePath and stop only those processes with scripts/stop-demo.ps1."
    }
    $staleStatePath = Join-Path $RuntimeRoot ("demo-processes-stale-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
    Move-Item -LiteralPath $StatePath -Destination $staleStatePath
    Write-Host "Archived stale demo process state to $staleStatePath; no process was stopped." -ForegroundColor Yellow
}

$pythonVersion = & $Python --version 2>&1
if ($LASTEXITCODE -ne 0 -or $pythonVersion -notmatch 'Python 3\.12\.') { throw "ReviewRisk expects Python 3.12 in the existing environment; found: $pythonVersion" }
$nodeVersion = & node --version
if ($LASTEXITCODE -ne 0) { throw 'Node.js is unavailable.' }
$npmVersion = & $NpmCmd --version
Write-Host "Using $pythonVersion, Node $nodeVersion, npm $npmVersion."

$DemoDbPath = Join-Path $RuntimeRoot ("reviews-demo-{0}.sqlite" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$environmentVariableNames = @(
    'REVIEWRISK_ADMIN_PASSWORD_HASH','REVIEWRISK_DB_PATH','REVIEWRISK_CLASSIFIER',
    'REVIEWRISK_CORS_ORIGINS','REVIEWRISK_ADMIN_USERNAME','REVIEWRISK_DATABASE_URL',
    'VITE_API_BASE_URL','PYTHONPATH'
)
$previousEnvironmentValues = [ordered]@{}
foreach ($name in $environmentVariableNames) {
    $previousEnvironmentValues[$name] = [System.Environment]::GetEnvironmentVariable($name, 'Process')
}

try {
$env:REVIEWRISK_DB_PATH = $DemoDbPath
$env:REVIEWRISK_CLASSIFIER = 'tfidf_linear_svm_calibrated'
$env:REVIEWRISK_CORS_ORIGINS = $WebUrl
$env:REVIEWRISK_ADMIN_USERNAME = 'demo-admin'
$env:REVIEWRISK_DATABASE_URL = 'sqlite:///' + $DemoDbPath.Replace('\','/')
Write-Host 'Set a temporary demo admin password. Input is hidden and only its PBKDF2 hash is passed to the backend.' -ForegroundColor Cyan
$hashOutput = & $Python -m backend.hash_admin_password
if ($LASTEXITCODE -ne 0 -or -not $hashOutput) { throw 'Could not create the temporary admin password hash.' }
$env:REVIEWRISK_ADMIN_PASSWORD_HASH = ($hashOutput | Select-Object -Last 1).Trim()
$env:VITE_API_BASE_URL = $ApiUrl

# Exercise the actual local SVM/vectorizer before starting either server.
$env:PYTHONPATH = $ProjectRoot
$modelCheck = & $Python -c "from ml.baseline_predict import predict_baseline; result = predict_baseline('Demo startup model check.', 'tfidf_linear_svm_calibrated'); assert result['dataset_label'] in ('CG','OR'); print('SVM and TF-IDF ready')"
if ($LASTEXITCODE -ne 0) { throw 'The saved Linear SVM or TF-IDF vectorizer failed its startup inference check.' }
Write-Host ($modelCheck | Select-Object -Last 1)

$backendLog = Join-Path $RuntimeRoot 'backend.stdout.log'
$backendErrorLog = Join-Path $RuntimeRoot 'backend.stderr.log'
$frontendLog = Join-Path $RuntimeRoot 'frontend.stdout.log'
$frontendErrorLog = Join-Path $RuntimeRoot 'frontend.stderr.log'
$backend = $null
$frontend = $null
try {
    $backend = Start-Process -FilePath $Python -ArgumentList @('-m','uvicorn','backend.main:app','--host','127.0.0.1','--port',"$BackendPort",'--workers','1') -WorkingDirectory $ProjectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $backendLog -RedirectStandardError $backendErrorLog
    Wait-HttpReady "$ApiUrl/health" $backend.Id 90
    $health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec 5
    if ($health.status -ne 'ok' -or $health.classifier -ne 'tfidf_linear_svm_calibrated' -or -not $health.classifier_available) { throw "Backend health/model check failed: $($health | ConvertTo-Json -Compress)" }

    $viteCli = Join-Path $FrontendRoot 'node_modules\vite\bin\vite.js'
    $frontend = Start-Process -FilePath $Node -ArgumentList @($viteCli,'--host','127.0.0.1','--port',"$FrontendPort",'--strictPort') -WorkingDirectory $FrontendRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $frontendLog -RedirectStandardError $frontendErrorLog
    Wait-HttpReady $WebUrl $frontend.Id 60

    $backendIdentity = Get-Process -Id $backend.Id -ErrorAction Stop
    $frontendIdentity = Get-Process -Id $frontend.Id -ErrorAction Stop
    $state = [pscustomobject]@{ ProjectRoot=$ProjectRoot; DemoDatabase=$DemoDbPath; PythonExecutable=$Python; NodeExecutable=$Node; BackendPid=$backend.Id; FrontendPid=$frontend.Id; BackendProcessStarted=$backendIdentity.StartTime.ToString('o'); FrontendProcessStarted=$frontendIdentity.StartTime.ToString('o'); BackendPort=$BackendPort; FrontendPort=$FrontendPort; Started=(Get-Date).ToString('o'); BackendLog=$backendLog; BackendErrorLog=$backendErrorLog; FrontendLog=$frontendLog; FrontendErrorLog=$frontendErrorLog }
    $state | ConvertTo-Json | Set-Content -LiteralPath $StatePath -Encoding UTF8
    Remove-Item Env:\REVIEWRISK_ADMIN_PASSWORD_HASH -ErrorAction SilentlyContinue
    Remove-Item Env:\REVIEWRISK_DB_PATH -ErrorAction SilentlyContinue
    Remove-Item Env:\REVIEWRISK_CLASSIFIER -ErrorAction SilentlyContinue
    Remove-Item Env:\REVIEWRISK_CORS_ORIGINS -ErrorAction SilentlyContinue
    Remove-Item Env:\REVIEWRISK_ADMIN_USERNAME -ErrorAction SilentlyContinue
    Remove-Item Env:\REVIEWRISK_DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:\VITE_API_BASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:\PYTHONPATH -ErrorAction SilentlyContinue
    [Console]::Out.WriteLine("ReviewRisk is ready: $WebUrl")
    [Console]::Out.WriteLine("Health check passed: $ApiUrl/health")
    [Console]::Out.WriteLine("Temporary database: $DemoDbPath")
    [Console]::Out.WriteLine('Admin username: demo-admin. Use the password you entered above.')
    [Console]::Out.WriteLine("Logs: $RuntimeRoot")
    [Console]::Out.WriteLine('Stop only these demo servers with: .\scripts\stop-demo.ps1')
    if (-not $NoBrowser) { Start-Process $WebUrl }
    $hashOutput = $null
} catch {
    foreach ($proc in @($frontend,$backend)) {
        if ($proc -and (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue)) { Stop-Process -Id $proc.Id -ErrorAction SilentlyContinue }
    }
    throw
}
} finally {
    foreach ($name in $environmentVariableNames) {
        $previousValue = $previousEnvironmentValues[$name]
        if ($null -eq $previousValue) {
            Remove-Item "Env:\$name" -ErrorAction SilentlyContinue
        } else {
            Set-Item "Env:\$name" -Value $previousValue
        }
    }
}
