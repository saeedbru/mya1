# Fix all hardcoded API URLs in remaining files

$files = @(
    "src\pages\materials\materialDetails.js",
    "src\pages\app\App.js", 
    "src\pages\activities\AddActivity.js",
    "src\pages\activities\Activitys.js",
    "src\pages\materials\AddMaterial.js",
    "src\components\tables\LaborTable.js"
)

foreach ($file in $files) {
    $fullPath = "d:\develope\A1\serverFiles\$file"
    if (Test-Path $fullPath) {
        Write-Host "Processing $file..."
        
        # Read content
        $content = Get-Content $fullPath -Raw
        
        # Add API_URL constant if not exists
        if (-not ($content -match "const API_URL = process\.env\.REACT_APP_API_URL")) {
            # Find a good place to insert API_URL constant
            if ($content -match "import.*from.*[`"`'];(\r?\n)") {
                $content = $content -replace "(import.*from.*[`"`'];(\r?\n))", "`$1`nconst API_URL = process.env.REACT_APP_API_URL || `"http://45.84.156.110:5000`";`$2"
            }
        }
        
        # Replace hardcoded URLs with template literals
        $content = $content -replace '"http://45\.84\.156\.240:5000/', '`${API_URL}/'
        $content = $content -replace "'http://45\.84\.156\.240:5000/", '`${API_URL}/'
        $content = $content -replace '`http://45\.84\.156\.240:5000/', '`${API_URL}/'
        
        # Write back
        Set-Content -Path $fullPath -Value $content -NoNewline
        Write-Host "??? Fixed $file"
    }
}

Write-Host "???? All files processed!"
