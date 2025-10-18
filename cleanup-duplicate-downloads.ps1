# Cleanup Duplicate Download Files
# This script removes duplicate download_* files when corresponding edited-* files exist

$storagePath = "C:\Projects\hunt-map-app\storage\database"

Write-Host "`n=== Duplicate Download Cleanup ===" -ForegroundColor Cyan
Write-Host "Scanning: $storagePath`n" -ForegroundColor Gray

# Get all download files
$downloadFiles = Get-ChildItem -Path $storagePath -Filter "download_*.jpg" -ErrorAction SilentlyContinue

if (-not $downloadFiles) {
    Write-Host "No download_* files found. Nothing to clean up." -ForegroundColor Green
    exit 0
}

$totalSize = 0
$deletedCount = 0
$skippedCount = 0
$deletedFiles = @()

foreach ($downloadFile in $downloadFiles) {
    # Extract UUID from filename patterns:
    # download_uuid_timestamp.jpg
    # download_edited-uuid_timestamp.jpg
    if ($downloadFile.Name -match "download_(edited-)?([a-f0-9\-]+)_\d+\.jpg") {
        $hasEditedPrefix = $matches[1]
        $uuid = $matches[2]
        
        # Construct the edited filename
        $editedFilename = if ($hasEditedPrefix) {
            "edited-$uuid.jpg"
        } else {
            "edited-$uuid.jpg"
        }
        
        $editedPath = Join-Path $storagePath $editedFilename
        
        # Check if corresponding edited file exists
        if (Test-Path $editedPath) {
            $fileSize = $downloadFile.Length
            $fileSizeKB = [math]::Round($fileSize / 1KB, 2)
            
            Write-Host "[DELETE] $($downloadFile.Name)" -ForegroundColor Yellow
            Write-Host "         Size: $fileSizeKB KB | Edited version exists: $editedFilename" -ForegroundColor Gray
            
            Remove-Item $downloadFile.FullName -Force
            
            $totalSize += $fileSize
            $deletedCount++
            $deletedFiles += $downloadFile.Name
        } else {
            Write-Host "[KEEP]   $($downloadFile.Name)" -ForegroundColor Green
            Write-Host "         No corresponding edited file found" -ForegroundColor Gray
            $skippedCount++
        }
    } else {
        Write-Host "[SKIP]   $($downloadFile.Name)" -ForegroundColor Magenta
        Write-Host "         Filename pattern not recognized" -ForegroundColor Gray
        $skippedCount++
    }
}

# Summary
Write-Host "`n=== Cleanup Summary ===" -ForegroundColor Cyan
Write-Host "Files deleted:   $deletedCount" -ForegroundColor Yellow
Write-Host "Files kept:      $skippedCount" -ForegroundColor Green
Write-Host "Space freed:     $([math]::Round($totalSize / 1MB, 2)) MB" -ForegroundColor Cyan

if ($deletedCount -gt 0) {
    Write-Host "`n=== Deleted Files ===" -ForegroundColor Yellow
    $deletedFiles | ForEach-Object { Write-Host "  - $_" -ForegroundColor Gray }
}

Write-Host "`nCleanup complete!" -ForegroundColor Green
