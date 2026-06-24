# Fix remaining API_BASE constants carefully

$files = @{
    "src\pages\app\App.js"                 = 92
    "src\pages\materials\Materials.js"     = 107
    "src\pages\projects\projectDetails.js" = 43
}

foreach ($file in $files.Keys) {
    $fullPath = "d:\develope\A1\serverFiles\$file"
    $lineNumber = $files[$file]
    
    if (Test-Path $fullPath) {
        Write-Host "Processing $file at line $lineNumber..."
        
        # Read all lines
        $lines = Get-Content $fullPath
        
        # Replace the specific line
        if ($lines[$lineNumber - 1] -eq '  const API_BASE = "http://45.84.156.110:5000";') {
            $lines[$lineNumber - 1] = '  const API_BASE = process.env.REACT_APP_API_URL || "http://45.84.156.110:5000";'
            Set-Content -Path $fullPath -Value $lines
            Write-Host "??? Fixed $file"
        }
        else {
            Write-Host "??????  Line $lineNumber in $file doesn't match expected pattern"
            Write-Host "   Found: $($lines[$lineNumber - 1])"
        }
    }
}

Write-Host "???? Processing complete!"
