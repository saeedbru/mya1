# A1 Production Health Check Script (PowerShell)
# Tests both frontend and backend connectivity

param(
    [string]$ServerIP = "45.84.156.110",
    [int]$FrontendPort = 3000,
    [int]$BackendPort = 5000
)

$FrontendURL = "http://$ServerIP`:$FrontendPort"
$BackendURL = "http://$ServerIP`:$BackendPort"

Write-Host "???? A1 Production Health Check" -ForegroundColor Blue
Write-Host "================================" -ForegroundColor Blue
Write-Host "Server IP: $ServerIP" -ForegroundColor Blue
Write-Host "Frontend URL: $FrontendURL" -ForegroundColor Blue
Write-Host "Backend URL: $BackendURL" -ForegroundColor Blue

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Url,
        [int]$ExpectedStatus = 200,
        [int]$TimeoutSeconds = 10
    )
    
    Write-Host "???? Checking $Name`: $Url" -ForegroundColor Cyan
    
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec $TimeoutSeconds -ErrorAction Stop
        
        if ($response.StatusCode -eq $ExpectedStatus) {
            Write-Host "??? $Name`: OK ($($response.StatusCode))" -ForegroundColor Green
            return $true
        } else {
            Write-Host "??????  $Name`: Unexpected status $($response.StatusCode)" -ForegroundColor Yellow
            return $false
        }
    }
    catch {
        Write-Host "??? $Name`: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

function Test-Processes {
    Write-Host "`n???? Checking running processes..." -ForegroundColor Cyan
    
    $frontendRunning = $false
    $backendRunning = $false
    
    try {
        # Check if processes are listening on expected ports
        $connections = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue
        
        $frontendRunning = $connections | Where-Object { $_.LocalPort -eq $FrontendPort } | Measure-Object | Select-Object -ExpandProperty Count -gt 0
        $backendRunning = $connections | Where-Object { $_.LocalPort -eq $BackendPort } | Measure-Object | Select-Object -ExpandProperty Count -gt 0
        
        if ($frontendRunning) {
            Write-Host "??? Frontend process detected on port $FrontendPort" -ForegroundColor Green
        } else {
            Write-Host "??? No process found on frontend port $FrontendPort" -ForegroundColor Red
        }
        
        if ($backendRunning) {
            Write-Host "??? Backend process detected on port $BackendPort" -ForegroundColor Green
        } else {
            Write-Host "??? No process found on backend port $BackendPort" -ForegroundColor Red
        }
    }
    catch {
        Write-Host "??????  Could not check processes: $($_.Exception.Message)" -ForegroundColor Yellow
    }
    
    return @{
        FrontendRunning = $frontendRunning
        BackendRunning = $backendRunning
    }
}

# Check processes first
$processResults = Test-Processes

# Test endpoints
Write-Host "`n???? Testing endpoints..." -ForegroundColor Cyan

$endpoints = @(
    @{ Name = "Frontend Root"; Url = $FrontendURL; Status = 200 },
    @{ Name = "Backend Health"; Url = "$BackendURL/health"; Status = 200 },
    @{ Name = "Backend Public Projects"; Url = "$BackendURL/public/projects"; Status = 200 },
    @{ Name = "Backend Public Users"; Url = "$BackendURL/public/users"; Status = 200 },
    @{ Name = "Backend Public Materials"; Url = "$BackendURL/public/materials"; Status = 200 },
    @{ Name = "Backend Public Activities"; Url = "$BackendURL/public/activitys"; Status = 200 },
    @{ Name = "Backend Public Services"; Url = "$BackendURL/public/services"; Status = 200 },
    @{ Name = "Backend Public Tools"; Url = "$BackendURL/public/tools"; Status = 200 },
    @{ Name = "Backend Slideshow"; Url = "$BackendURL/slideshow"; Status = 200 }
)

$endpointResults = @{}
foreach ($endpoint in $endpoints) {
    $endpointResults[$endpoint.Name] = Test-Endpoint -Name $endpoint.Name -Url $endpoint.Url -ExpectedStatus $endpoint.Status
    Start-Sleep -Milliseconds 500  # Small delay between requests
}

# Summary
Write-Host "`n???? Health Check Summary" -ForegroundColor Blue
Write-Host "========================" -ForegroundColor Blue

$allEndpointsOk = ($endpointResults.Values | Where-Object { $_ -eq $false } | Measure-Object).Count -eq 0
$processesOk = $processResults.FrontendRunning -and $processResults.BackendRunning

if ($allEndpointsOk -and $processesOk) {
    Write-Host "???? All systems operational!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "??????  Some issues detected:" -ForegroundColor Red
    
    if (-not $processResults.FrontendRunning) {
        Write-Host "  - Frontend process not running" -ForegroundColor Red
    }
    
    if (-not $processResults.BackendRunning) {
        Write-Host "  - Backend process not running" -ForegroundColor Red
    }
    
    $endpointResults.GetEnumerator() | ForEach-Object {
        if (-not $_.Value) {
            Write-Host "  - $($_.Key) endpoint failed" -ForegroundColor Red
        }
    }
    
    Write-Host "`n???? Troubleshooting tips:" -ForegroundColor Yellow
    Write-Host "  - Check if backend server is running: node a1-backend/server.js" -ForegroundColor Yellow
    Write-Host "  - Check if frontend is built and served: npm run build; node serve-build.js" -ForegroundColor Yellow  
    Write-Host "  - Verify environment variables are set correctly" -ForegroundColor Yellow
    Write-Host "  - Check server logs for errors" -ForegroundColor Yellow
    Write-Host "  - Verify firewall settings allow traffic on ports $FrontendPort and $BackendPort" -ForegroundColor Yellow
    
    exit 1
}
