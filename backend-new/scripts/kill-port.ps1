param(
  [int]$Port,
  [switch]$Force
)

if (-not $Port) {
  Write-Host "Usage: .\kill-port.ps1 -Port <port> [-Force]"
  exit 1
}

$connections = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
if (-not $connections) {
  Write-Host "No process found on port $Port"
  exit 0
}

$pids = $connections.OwningProcess | Sort-Object -Unique
$dockerProcessNames = @('com.docker.backend', 'vpnkit', 'com.docker.proxy', 'docker')
foreach ($processId in $pids) {
  try {
    $proc = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($proc -and ($dockerProcessNames -contains $proc.ProcessName)) {
      Write-Host "Skipped Docker process $processId ($($proc.ProcessName)) using port $Port"
      continue
    }
    Stop-Process -Id $processId -Force -ErrorAction Stop
    $procName = if ($proc) { $proc.ProcessName } else { "unknown" }
    Write-Host "Killed process $processId ($procName) using port $Port"
  } catch {
    Write-Host ("Could not kill process {0} on port {1}: {2}" -f $processId, $Port, $_.ToString())
  }
}
