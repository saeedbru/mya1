#!/usr/bin/env pwsh
# Quick script to check build files and their API URLs

Write-Host "Checking build files for API URLs..." -ForegroundColor Blue

$buildDir = ".\build"
if (-not (Test-Path $buildDir)) {
    Write-Host "Build directory not found!" -ForegroundColor Red
    Write-Host "Run 'npm run build' first." -ForegroundColor Yellow
    exit 1
}

# Find main JS file
$jsFiles = Get-ChildItem -Path "$buildDir\static\js" -Filter "main.*.js"
if ($jsFiles.Count -eq 0) {
    Write-Host "No main JS files found in build!" -ForegroundColor Red
    exit 1
}

$mainJsFile = $jsFiles[0].FullName
Write-Host "Checking file: $($jsFiles[0].Name)" -ForegroundColor Cyan

# Check for different API URLs
$content = Get-Content $mainJsFile -Raw

Write-Host ""
Write-Host "API URL Analysis:" -ForegroundColor Yellow

# Check for localhost
$localhostCount = ([regex]::Matches($content, "localhost:5000")).Count
if ($localhostCount -gt 0) {
    Write-Host "Found localhost:5000 references: $localhostCount" -ForegroundColor Red
    Write-Host "This will cause ERR_CONNECTION_REFUSED in VPS!" -ForegroundColor Red
} else {
    Write-Host "No localhost:5000 references found" -ForegroundColor Green
}

# Check for VPS IP
$vpsCount = ([regex]::Matches($content, "45\.84\.156\.240:5000")).Count
if ($vpsCount -gt 0) {
    Write-Host "Found VPS IP references: $vpsCount" -ForegroundColor Green
    Write-Host "Frontend will connect to VPS backend" -ForegroundColor Green
} else {
    Write-Host "No VPS IP references found!" -ForegroundColor Yellow
}

# File size info
$fileSize = [math]::Round((Get-Item $mainJsFile).Length / 1KB, 2)
Write-Host "Main JS file size: $fileSize KB" -ForegroundColor Cyan

# Check build timestamp
$buildTime = (Get-Item $mainJsFile).LastWriteTime
Write-Host "Build timestamp: $buildTime" -ForegroundColor Cyan

# Summary
Write-Host ""
Write-Host "Summary:" -ForegroundColor Blue
if ($localhostCount -eq 0 -and $vpsCount -gt 0) {
    Write-Host "Build is ready for VPS deployment!" -ForegroundColor Green
    Write-Host "No localhost references, VPS IP configured correctly" -ForegroundColor Green
} elseif ($localhostCount -gt 0) {
    Write-Host "Build contains localhost references!" -ForegroundColor Red
    Write-Host "Need to rebuild with production environment" -ForegroundColor Yellow
    Write-Host "Run: npm run build (with .env.production)" -ForegroundColor Yellow
} else {
    Write-Host "Build status unclear, manual check needed" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Next steps:" -ForegroundColor Blue
Write-Host "1. If build is ready, run upload script" -ForegroundColor White
Write-Host "2. Or manually copy build files to VPS" -ForegroundColor White