param(
  [int]$Port = 5000
)

# Stop existing server on the port
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($conn) {
  Write-Host "Stopping process on port $Port (PID $($conn.OwningProcess))"
  try { Stop-Process -Id $conn.OwningProcess -Force } catch {}
}

Push-Location "F:\A12\a1-backend"
$env:PORT = "$Port"
Write-Host "Starting backend on port $Port"
node server.js
