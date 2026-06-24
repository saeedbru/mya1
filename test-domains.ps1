# Test domain configuration after DNS setup
Write-Host "Testing domain configuration..." -ForegroundColor Green

# Test DNS resolution
Write-Host "`nTesting DNS resolution:" -ForegroundColor Yellow
try {
    $mya1 = Resolve-DnsName "mya1.ir" -Type A -ErrorAction SilentlyContinue
    if ($mya1) {
        Write-Host "✅ mya1.ir resolves to: $($mya1.IPAddress)" -ForegroundColor Green
    }
    else {
        Write-Host "❌ mya1.ir DNS not resolved" -ForegroundColor Red
    }
}
catch {
    Write-Host "❌ Error resolving mya1.ir: $($_.Exception.Message)" -ForegroundColor Red
}

try {
    $myaone = Resolve-DnsName "myaone.ir" -Type A -ErrorAction SilentlyContinue
    if ($myaone) {
        Write-Host "✅ myaone.ir resolves to: $($myaone.IPAddress)" -ForegroundColor Green
    }
    else {
        Write-Host "❌ myaone.ir DNS not resolved" -ForegroundColor Red
    }
}
catch {
    Write-Host "❌ Error resolving myaone.ir: $($_.Exception.Message)" -ForegroundColor Red
}

# Test WWW subdomains
try {
    $wwwmya1 = Resolve-DnsName "www.mya1.ir" -Type A -ErrorAction SilentlyContinue
    if ($wwwmya1) {
        Write-Host "✅ www.mya1.ir resolves to: $($wwwmya1.IPAddress)" -ForegroundColor Green
    }
    else {
        Write-Host "❌ www.mya1.ir DNS not resolved" -ForegroundColor Red
    }
}
catch {
    Write-Host "❌ Error resolving www.mya1.ir: $($_.Exception.Message)" -ForegroundColor Red
}

try {
    $wwwmyaone = Resolve-DnsName "www.myaone.ir" -Type A -ErrorAction SilentlyContinue
    if ($wwwmyaone) {
        Write-Host "✅ www.myaone.ir resolves to: $($wwwmyaone.IPAddress)" -ForegroundColor Green
    }
    else {
        Write-Host "❌ www.myaone.ir DNS not resolved" -ForegroundColor Red
    }
}
catch {
    Write-Host "❌ Error resolving www.myaone.ir: $($_.Exception.Message)" -ForegroundColor Red
}

# Test HTTP connectivity (if DNS is working)
Write-Host "`nTesting HTTP connectivity:" -ForegroundColor Yellow

$domains = @("mya1.ir", "www.mya1.ir", "myaone.ir", "www.myaone.ir")
foreach ($domain in $domains) {
    try {
        $response = Invoke-WebRequest -Uri "http://$domain`:3000" -Method Head -TimeoutSec 10 -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) {
            Write-Host "✅ $domain`:3000 is accessible" -ForegroundColor Green
        }
        else {
            Write-Host "⚠️  $domain`:3000 returned status: $($response.StatusCode)" -ForegroundColor Yellow
        }
    }
    catch {
        Write-Host "❌ $domain`:3000 is not accessible: $($_.Exception.Message)" -ForegroundColor Red
    }
}

Write-Host "`nDomain testing completed!" -ForegroundColor Green
Write-Host "Note: DNS changes may take 24-48 hours to propagate globally." -ForegroundColor Cyan