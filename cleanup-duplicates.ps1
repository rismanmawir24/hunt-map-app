# Hunt Map App - Cleanup Duplicate Files
# Script untuk menghapus file duplikat dan tidak terpakai
# Jalankan dengan: .\cleanup-duplicates.ps1

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  HUNT MAP - FILE CLEANUP SCRIPT" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Konfirmasi
Write-Host "⚠️  WARNING: Script ini akan menghapus file duplikat!" -ForegroundColor Yellow
Write-Host ""
Write-Host "Files yang akan dihapus:" -ForegroundColor Yellow
Write-Host "  - Obsolete BAT files (start-hunt-map.bat, dll)" -ForegroundColor Gray
Write-Host "  - Duplicate installers (install-service.js, dll)" -ForegroundColor Gray
Write-Host "  - Redundant documentation (AUTO-START-GUIDE.md, dll)" -ForegroundColor Gray
Write-Host "  - Unused servers (minimal-server.js, dll)" -ForegroundColor Gray
Write-Host ""
Write-Host "📋 Lihat FILE-CLEANUP-REPORT.md untuk detail lengkap" -ForegroundColor Cyan
Write-Host ""

$confirmation = Read-Host "Lanjutkan? (y/n)"
if ($confirmation -ne 'y') {
    Write-Host "❌ Dibatalkan" -ForegroundColor Red
    exit
}

Write-Host ""
Write-Host "[1/5] Creating backup..." -ForegroundColor Yellow

# Create backup folder
$backupFolder = "backup_$(Get-Date -Format 'yyyyMMdd_HHmmss')"
New-Item -ItemType Directory -Path $backupFolder -Force | Out-Null
Write-Host "✅ Backup folder: $backupFolder" -ForegroundColor Green

# Counter
$deletedCount = 0
$backedUpCount = 0

# Function to safely delete file
function Remove-FileWithBackup {
    param($filePath)
    
    if (Test-Path $filePath) {
        # Backup first
        $fileName = Split-Path $filePath -Leaf
        Copy-Item $filePath -Destination "$backupFolder\$fileName" -Force
        $script:backedUpCount++
        
        # Delete
        Remove-Item $filePath -Force
        $script:deletedCount++
        Write-Host "  ✅ Deleted: $fileName" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "[2/5] Removing obsolete BAT files..." -ForegroundColor Yellow
Remove-FileWithBackup "start-hunt-map.bat"
Remove-FileWithBackup "start-silent.bat"
Remove-FileWithBackup "stop-hunt-map.bat"
Remove-FileWithBackup "start-tunnel.bat"
Remove-FileWithBackup "open-control-panel.bat"
Remove-FileWithBackup "start-invisible.vbs"

Write-Host ""
Write-Host "[3/5] Removing duplicate installers..." -ForegroundColor Yellow
Remove-FileWithBackup "install-cloudflare-tunnel.ps1"
Remove-FileWithBackup "install-service.ps1"
Remove-FileWithBackup "install-service.js"
Remove-FileWithBackup "install-service-panel.js"
Remove-FileWithBackup "uninstall-service.js"
Remove-FileWithBackup "uninstall-service-panel.js"
Remove-FileWithBackup "install-chrome.ps1"

Write-Host ""
Write-Host "[4/5] Removing unused servers..." -ForegroundColor Yellow
Remove-FileWithBackup "minimal-server.js"
Remove-FileWithBackup "service-server.js"
Remove-FileWithBackup "start-hidden.js"
Remove-FileWithBackup "test-share.js"

Write-Host ""
Write-Host "[5/5] Removing redundant documentation..." -ForegroundColor Yellow
Remove-FileWithBackup "AUTO-START-GUIDE.md"
Remove-FileWithBackup "AUTO-START-SUMMARY.md"
Remove-FileWithBackup "INSTALL-TUNNEL.md"
Remove-FileWithBackup "STORAGE-RETENTION-GUIDE.md"
Remove-FileWithBackup "CHANGELOG-STORAGE-FEATURE.md"
Remove-FileWithBackup "STATUS-REPORT.md"

# Optional cleanup (confirm separately)
Write-Host ""
Write-Host "📁 Optional cleanup (scripts folder):" -ForegroundColor Cyan
$cleanupScripts = Read-Host "Hapus scripts/uninstall-cloudflared.ps1 dan scripts/track-cloudflared.ps1? (y/n)"
if ($cleanupScripts -eq 'y') {
    Remove-FileWithBackup "scripts\uninstall-cloudflared.ps1"
    Remove-FileWithBackup "scripts\track-cloudflared.ps1"
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  CLEANUP SELESAI!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "📊 Summary:" -ForegroundColor Cyan
Write-Host "   Files backed up: $backedUpCount" -ForegroundColor White
Write-Host "   Files deleted: $deletedCount" -ForegroundColor White
Write-Host "   Backup location: $backupFolder" -ForegroundColor White
Write-Host ""
Write-Host "✅ File duplikat berhasil dibersihkan!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next steps:" -ForegroundColor Yellow
Write-Host "   1. Cek aplikasi masih berjalan: http://localhost:8947" -ForegroundColor Gray
Write-Host "   2. Cek service: .\check-services.ps1" -ForegroundColor Gray
Write-Host "   3. Jika ada masalah, restore dari: $backupFolder" -ForegroundColor Gray
Write-Host ""
Write-Host "Press any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
