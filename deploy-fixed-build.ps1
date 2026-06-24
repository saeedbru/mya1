# Deploy fixed build to VPS - resolves ReferenceError: getAPIBaseURL is not defined
# This script deploys the production build with all getAPIBaseURL import fixes

Write-Host "=== A12 VPS Deployment Script ===" -ForegroundColor Green
Write-Host "Deploying fixed build to resolve ReferenceError..." -ForegroundColor Yellow

# Ensure we're in the correct directory
Set-Location "d:\develope\A12"

# Verify build exists
if (-not (Test-Path ".\build")) {
    Write-Host "Error: Build directory not found. Run 'npm run build' first." -ForegroundColor Red
    exit 1
}

# Check if the main.js file contains getAPIBaseURL
$mainJsFile = Get-ChildItem ".\build\static\js\main.*.js" | Select-Object -First 1
if ($mainJsFile) {
    $getAPIBaseURLCount = (Get-Content $mainJsFile.FullName | Select-String -Pattern 'getAPIBaseURL' | Measure-Object).Count
    $localhostCount = (Get-Content $mainJsFile.FullName | Select-String -Pattern "localhost:5000" | Measure-Object).Count
    $vpsIPCount = (Get-Content $mainJsFile.FullName | Select-String -Pattern "45\.84\.156\.240" | Measure-Object).Count
    
    Write-Host "Build Verification:" -ForegroundColor Cyan
    Write-Host "  ✓ getAPIBaseURL references: $getAPIBaseURLCount" -ForegroundColor Green
    Write-Host "  ✓ localhost fallbacks: $localhostCount" -ForegroundColor Green  
    Write-Host "  ✓ VPS IP references: $vpsIPCount" -ForegroundColor Green
    
    if ($getAPIBaseURLCount -eq 0) {
        Write-Host "Error: getAPIBaseURL not found in build. This will cause ReferenceError." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "Error: Could not find main.js file in build." -ForegroundColor Red
    exit 1
}

Write-Host "`nAttempting deployment to VPS..." -ForegroundColor Yellow

# Try to deploy using SCP
try {
    Set-Location ".\build"
    scp -r * root@45.84.156.110:/var/www/html/
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Successfully deployed to VPS!" -ForegroundColor Green
        Write-Host "  - ReferenceError should now be resolved" -ForegroundColor Green
        Write-Host "  - Application should work properly on VPS" -ForegroundColor Green
        Write-Host "  - Visit: http://45.84.156.110:5000" -ForegroundColor Cyan
    } else {
        Write-Host "× Deployment failed with exit code $LASTEXITCODE" -ForegroundColor Red
        Write-Host "  Try manual deployment or check SSH credentials" -ForegroundColor Yellow
    }
} catch {
    Write-Host "× Deployment error: $($_.Exception.Message)" -ForegroundColor Red
}

Set-Location ".."
Write-Host "`n=== Deployment Complete ===" -ForegroundColor Green