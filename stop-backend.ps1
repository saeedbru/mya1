param(
  [int]$Port = 5000
)

$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($conn) {
  Write-Host "Stopping backend on port $Port (PID $($conn.OwningProcess))"
  try { Stop-Process -Id $conn.OwningProcess -Force } catch {}
} else {
  Write-Host "No backend found listening on port $Port"
}
