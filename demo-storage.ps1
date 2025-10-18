#!/usr/bin/env powershell

# Hunt Map App - Storage & Archive Demo Script
# Demonstrasi fitur penyimpanan gambar dan arsip

Write-Host "🗂️  Hunt Map App - Storage & Archive System Demo" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:8947"

# 1. Cek status storage saat ini
Write-Host "📊 1. Status Storage Saat Ini:" -ForegroundColor Yellow
try {
    $status = Invoke-RestMethod -Uri "$baseUrl/status" -Method GET
    Write-Host "   Server: $($status.server)" -ForegroundColor Green
    Write-Host "   Uptime: $([math]::Round($status.uptime/3600, 2)) hours" -ForegroundColor Green
    Write-Host ""
    Write-Host "   📁 Folder Proses:" -ForegroundColor Magenta
    Write-Host "      Path: $($status.proses_folder.path)" -ForegroundColor White
    Write-Host "      Files: $($status.proses_folder.file_count)" -ForegroundColor White
    Write-Host "      Size: $($status.proses_folder.total_size_mb) MB" -ForegroundColor White
    Write-Host ""
    Write-Host "   🗄️  Folder Storage/Database:" -ForegroundColor Magenta
    Write-Host "      Path: $($status.storage_folder.path)" -ForegroundColor White
    Write-Host "      Images: $($status.storage_folder.file_count)" -ForegroundColor White
    Write-Host "      Meta entries: $($status.storage_folder.meta_entries)" -ForegroundColor White
    
    if ($status.storage_folder.PSObject.Properties.Name -contains "downloaded_files") {
        Write-Host "      Downloaded files: $($status.storage_folder.downloaded_files)" -ForegroundColor White
        Write-Host "      Finalized files: $($status.storage_folder.finalized_files)" -ForegroundColor White
    }
} catch {
    Write-Host "   ❌ Server tidak dapat diakses di $baseUrl" -ForegroundColor Red
    Write-Host "   Please ensure Hunt Map App is running on port 8947" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "🏗️  2. Arsitektur Penyimpanan:" -ForegroundColor Yellow
Write-Host "   📂 storage/database/ - Gambar final & arsip download/share" -ForegroundColor Green
Write-Host "   📂 proses/ - File sementara (auto-cleanup 60 menit)" -ForegroundColor Green
Write-Host ""

Write-Host "💾 3. Fitur Automatic Archiving:" -ForegroundColor Yellow
Write-Host "   📥 Download Archiving:" -ForegroundColor Cyan
Write-Host "      - Saat user download gambar hunt map" -ForegroundColor White
Write-Host "      - Otomatis tersimpan: downloaded_{timestamp}_{filename}" -ForegroundColor White
Write-Host "      - Metadata tracking di meta.json" -ForegroundColor White
Write-Host ""
Write-Host "   📤 Share Archiving:" -ForegroundColor Cyan  
Write-Host "      - Saat user share ke WhatsApp/Telegram/FB/IG/Twitter" -ForegroundColor White
Write-Host "      - Otomatis tersimpan: shared_{timestamp}_{filename}" -ForegroundColor White
Write-Host "      - Tracking platform, waktu, dan pesan share" -ForegroundColor White
Write-Host ""
Write-Host "   🏁 Finalization Archiving:" -ForegroundColor Cyan
Write-Host "      - Saat hunt map selesai (arrow + note)" -ForegroundColor White
Write-Host "      - Tersimpan sebagai: {id}.jpg di storage/database/" -ForegroundColor White
Write-Host "      - Metadata lengkap untuk referensi" -ForegroundColor White

Write-Host ""
Write-Host "🔧 4. Management APIs (Untuk server dengan update terbaru):" -ForegroundColor Yellow
Write-Host "   GET  /api/archive - List file yang diarsipkan" -ForegroundColor Cyan
Write-Host "   POST /api/archive/cleanup - Cleanup file lama" -ForegroundColor Cyan
Write-Host "   GET  /api/stats - Statistik aktivitas sharing/download" -ForegroundColor Cyan

Write-Host ""
Write-Host "📁 5. Struktur File Saat Ini:" -ForegroundColor Yellow

# List file di storage/database
$storageDir = "C:\Projects\hunt-map-app\storage\database"
if (Test-Path $storageDir) {
    $storageFiles = Get-ChildItem $storageDir -File | Sort-Object LastWriteTime -Descending | Select-Object -First 10
    if ($storageFiles.Count -gt 0) {
        Write-Host "   📂 storage/database/ (10 file terbaru):" -ForegroundColor Magenta
        foreach ($file in $storageFiles) {
            $size = [math]::Round($file.Length / 1024, 1)
            $age = [math]::Round((Get-Date).Subtract($file.LastWriteTime).TotalHours, 1)
            Write-Host "      $($file.Name) ($size KB, $age hours ago)" -ForegroundColor White
        }
    } else {
        Write-Host "   📂 storage/database/ (kosong)" -ForegroundColor Gray
    }
} else {
    Write-Host "   📂 storage/database/ (folder tidak ditemukan)" -ForegroundColor Red
}

# List file di proses
$prosesDir = "C:\Projects\hunt-map-app\proses"
if (Test-Path $prosesDir) {
    $prosesFiles = Get-ChildItem $prosesDir -File | Sort-Object LastWriteTime -Descending | Select-Object -First 5
    if ($prosesFiles.Count -gt 0) {
        Write-Host "   📂 proses/ (5 file terbaru):" -ForegroundColor Magenta
        foreach ($file in $prosesFiles) {
            $size = [math]::Round($file.Length / 1024, 1)
            $age = [math]::Round((Get-Date).Subtract($file.LastWriteTime).TotalMinutes, 1)
            Write-Host "      $($file.Name) ($size KB, $age minutes ago)" -ForegroundColor White
        }
    } else {
        Write-Host "   📂 proses/ (kosong - auto-cleanup aktif)" -ForegroundColor Gray
    }
} else {
    Write-Host "   📂 proses/ (folder tidak ditemukan)" -ForegroundColor Red
}

Write-Host ""
Write-Host "✅ Storage dan Archive System siap digunakan!" -ForegroundColor Green
Write-Host "📖 Dokumentasi lengkap: README-STORAGE.md" -ForegroundColor Blue
Write-Host ""