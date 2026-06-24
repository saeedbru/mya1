#!/usr/bin/env pwsh
# PowerShell script to upload build files to VPS

Write-Host "🚀 Uploading built frontend to VPS..." -ForegroundColor Blue

# VPS Configuration
$VPS_IP = "45.84.156.110"
$VPS_USER = "root"  # Change this if using different user
$BUILD_DIR = ".\build"
$REMOTE_PATH = "/var/www/html"  # Nginx default, change if different

# Check if build directory exists
if (-not (Test-Path $BUILD_DIR)) {
    Write-Host "❌ Error: Build directory not found at $BUILD_DIR" -ForegroundColor Red
    Write-Host "Please run 'npm run build' first!" -ForegroundColor Yellow
    exit 1
}

Write-Host "📁 Found build directory: $BUILD_DIR" -ForegroundColor Green

# Get build info
$buildFiles = Get-ChildItem -Path $BUILD_DIR -Recurse -File
$buildSize = ($buildFiles | Measure-Object -Property Length -Sum).Sum
$buildSizeMB = [math]::Round($buildSize / 1MB, 2)

Write-Host "📊 Build contains $($buildFiles.Count) files ($buildSizeMB MB)" -ForegroundColor Cyan

# Create archive for faster upload
$zipPath = ".\build-$(Get-Date -Format 'yyyyMMdd-HHmmss').zip"
Write-Host "📦 Creating archive: $zipPath" -ForegroundColor Yellow

try {
    # Create zip file
    Compress-Archive -Path "$BUILD_DIR\*" -DestinationPath $zipPath -Force
    Write-Host "✅ Archive created successfully" -ForegroundColor Green
    
    # Upload via SCP (requires SSH key or password)
    Write-Host "🌐 Uploading to VPS..." -ForegroundColor Blue
    
    # Method 1: Using SCP (if available)
    if (Get-Command scp -ErrorAction SilentlyContinue) {
        Write-Host "📤 Using SCP for upload..." -ForegroundColor Cyan
        & scp $zipPath "${VPS_USER}@${VPS_IP}:/tmp/"
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ File uploaded successfully" -ForegroundColor Green
            
            # Extract and deploy on server
            Write-Host "🔄 Deploying on server..." -ForegroundColor Blue
            $sshCommands = @(
                "cd /tmp",
                "unzip -o $([System.IO.Path]::GetFileName($zipPath)) -d /tmp/build_new/",
                "rm -rf $REMOTE_PATH/*",
                "cp -r /tmp/build_new/* $REMOTE_PATH/",
                "chown -R www-data:www-data $REMOTE_PATH",
                "chmod -R 755 $REMOTE_PATH",
                "rm -rf /tmp/build_new/",
                "rm /tmp/$([System.IO.Path]::GetFileName($zipPath))"
            )
            
            foreach ($cmd in $sshCommands) {
                & ssh "${VPS_USER}@${VPS_IP}" $cmd
                if ($LASTEXITCODE -ne 0) {
                    Write-Host "⚠️  Warning: Command failed: $cmd" -ForegroundColor Yellow
                }
            }
            
            Write-Host "🎉 Deployment completed!" -ForegroundColor Green
            Write-Host "🌐 Frontend available at: http://$VPS_IP:3000" -ForegroundColor Cyan
        } else {
            Write-Host "❌ Upload failed!" -ForegroundColor Red
        }
    } else {
        Write-Host "❌ SCP not available. Please install OpenSSH or use alternative method." -ForegroundColor Red
        Write-Host "💡 Alternative: Use FileZilla, WinSCP, or copy files manually." -ForegroundColor Yellow
        Write-Host "📁 Upload this zip file to your VPS: $zipPath" -ForegroundColor Cyan
    }
    
} catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
} finally {
    # Cleanup
    if (Test-Path $zipPath) {
        Remove-Item $zipPath -Force
        Write-Host "🧹 Cleanup: Removed temporary zip file" -ForegroundColor Gray
    }
}

Write-Host "`n📋 Manual deployment steps if needed:" -ForegroundColor Yellow
Write-Host "1. Copy build/* files to your VPS" -ForegroundColor White
Write-Host "2. Place them in your web server directory (usually /var/www/html)" -ForegroundColor White
Write-Host "3. Set proper permissions: chmod -R 755 /var/www/html" -ForegroundColor White
Write-Host "4. Restart your web server if needed" -ForegroundColor White