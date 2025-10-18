# Script untuk memastikan Hunt Map dan Cloudflare Tunnel otomatis start saat PC menyala
# Dibuat: 16 Oktober 2025
# Fungsi: Set semua service ke Automatic dan start semuanya

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  HUNT MAP AUTO-START CONFIGURATION" -ForegroundColor Cyan
Write-Host "  Memastikan website online otomatis saat PC menyala" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "ERROR: Script ini membutuhkan Administrator privileges!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Cara menjalankan:" -ForegroundColor Yellow
    Write-Host "1. Klik kanan PowerShell" -ForegroundColor White
    Write-Host "2. Pilih 'Run as Administrator'" -ForegroundColor White
    Write-Host "3. Jalankan: cd C:\Projects\hunt-map-app" -ForegroundColor White
    Write-Host "4. Jalankan: .\ensure-auto-start-all.ps1" -ForegroundColor White
    Write-Host ""
    pause
    exit 1
}

Write-Host "Memeriksa semua service Hunt Map..." -ForegroundColor Yellow
Write-Host ""

# Define services that need to be running
$services = @(
    @{
        Name = "huntmapgenerator.exe"
        DisplayName = "Hunt Map Generator (Node.js Server)"
        Required = $true
        Port = 8947
    },
    @{
        Name = "CloudflaredTunnel"
        DisplayName = "Cloudflare Tunnel (qr-drive.uk)"
        Required = $true
        Port = $null
    },
    @{
        Name = "huntmapcontrolpanel.exe"
        DisplayName = "Hunt Map Control Panel"
        Required = $false
        Port = $null
    }
)

$allSuccess = $true

foreach ($svc in $services) {
    Write-Host "Memeriksa service: $($svc.DisplayName)" -ForegroundColor Cyan
    Write-Host "  Service Name: $($svc.Name)" -ForegroundColor Gray
    
    $service = Get-Service -Name $svc.Name -ErrorAction SilentlyContinue
    
    if (-not $service) {
        Write-Host "  ✗ Service tidak ditemukan!" -ForegroundColor Red
        
        if ($svc.Required) {
            Write-Host "  ! Service ini WAJIB untuk website online!" -ForegroundColor Red
            $allSuccess = $false
        }
        
        Write-Host ""
        continue
    }
    
    # Show current status
    Write-Host "  Status Sekarang: $($service.Status)" -ForegroundColor White
    Write-Host "  StartType: $($service.StartType)" -ForegroundColor White
    
    # Set to Automatic if not already
    if ($service.StartType -ne "Automatic") {
        Write-Host "  → Mengubah StartType ke Automatic..." -ForegroundColor Yellow
        try {
            Set-Service -Name $svc.Name -StartupType Automatic
            Write-Host "  ✓ StartType berhasil diubah ke Automatic" -ForegroundColor Green
        }
        catch {
            Write-Host "  ✗ Gagal mengubah StartType: $_" -ForegroundColor Red
            $allSuccess = $false
        }
    }
    else {
        Write-Host "  ✓ StartType sudah Automatic" -ForegroundColor Green
    }
    
    # Start service if stopped
    if ($service.Status -ne "Running") {
        Write-Host "  → Memulai service..." -ForegroundColor Yellow
        try {
            Start-Service -Name $svc.Name
            Start-Sleep -Seconds 3
            
            $service = Get-Service -Name $svc.Name
            if ($service.Status -eq "Running") {
                Write-Host "  ✓ Service berhasil dijalankan!" -ForegroundColor Green
            }
            else {
                Write-Host "  ✗ Service gagal start. Status: $($service.Status)" -ForegroundColor Red
                
                if ($svc.Required) {
                    $allSuccess = $false
                }
            }
        }
        catch {
            Write-Host "  ✗ Error starting service: $_" -ForegroundColor Red
            
            if ($svc.Required) {
                $allSuccess = $false
            }
        }
    }
    else {
        Write-Host "  ✓ Service sudah running" -ForegroundColor Green
    }
    
    # Test port if specified
    if ($svc.Port) {
        Write-Host "  → Testing port $($svc.Port)..." -ForegroundColor Yellow
        try {
            $response = Invoke-WebRequest -Uri "http://localhost:$($svc.Port)" -TimeoutSec 5 -UseBasicParsing
            Write-Host "  ✓ Port $($svc.Port) merespon! (Status: $($response.StatusCode))" -ForegroundColor Green
        }
        catch {
            Write-Host "  ✗ Port $($svc.Port) tidak merespon!" -ForegroundColor Red
            
            if ($svc.Required) {
                $allSuccess = $false
            }
        }
    }
    
    Write-Host ""
}

Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  FINAL STATUS CHECK" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

# Final status check
Write-Host "Status semua service:" -ForegroundColor Yellow
Write-Host ""

$services | ForEach-Object {
    $service = Get-Service -Name $_.Name -ErrorAction SilentlyContinue
    if ($service) {
        $statusColor = if ($service.Status -eq "Running") { "Green" } else { "Red" }
        $statusIcon = if ($service.Status -eq "Running") { "✓" } else { "✗" }
        
        Write-Host "  $statusIcon $($_.DisplayName)" -ForegroundColor $statusColor
        Write-Host "    Status: $($service.Status)" -ForegroundColor White
        Write-Host "    StartType: $($service.StartType)" -ForegroundColor White
    }
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  TESTING ENDPOINTS" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

# Test local server
Write-Host "1. Testing server lokal (http://localhost:8947)..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8947" -TimeoutSec 5 -UseBasicParsing
    Write-Host "   ✓ Server lokal ONLINE! (Status: $($response.StatusCode))" -ForegroundColor Green
}
catch {
    Write-Host "   ✗ Server lokal OFFLINE!" -ForegroundColor Red
    Write-Host "   Error: $_" -ForegroundColor Gray
    $allSuccess = $false
}

Write-Host ""

# Test Cloudflare Tunnel
Write-Host "2. Testing Cloudflare Tunnel (https://qr-drive.uk)..." -ForegroundColor Yellow
Write-Host "   Tunggu 10 detik untuk tunnel terhubung..." -ForegroundColor Gray
Start-Sleep -Seconds 10

try {
    $response = Invoke-WebRequest -Uri "https://qr-drive.uk" -TimeoutSec 15 -UseBasicParsing
    Write-Host "   ✓ Website ONLINE via Cloudflare! (Status: $($response.StatusCode))" -ForegroundColor Green
}
catch {
    Write-Host "   ✗ Website OFFLINE via Cloudflare!" -ForegroundColor Red
    Write-Host "   Error: $_" -ForegroundColor Gray
    Write-Host ""
    Write-Host "   Troubleshooting:" -ForegroundColor Yellow
    Write-Host "   - Tunggu 30 detik lagi, tunnel mungkin masih connecting" -ForegroundColor White
    Write-Host "   - Cek Cloudflare Dashboard: https://dash.cloudflare.com/" -ForegroundColor White
    Write-Host "   - Jalankan: .\fix-cloudflare-tunnel.ps1" -ForegroundColor White
    $allSuccess = $false
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "  HASIL KONFIGURASI" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

if ($allSuccess) {
    Write-Host "✓ SUKSES! Website akan otomatis online saat PC menyala!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Cara test:" -ForegroundColor Cyan
    Write-Host "1. Restart PC Anda" -ForegroundColor White
    Write-Host "2. Tunggu 30 detik setelah login Windows" -ForegroundColor White
    Write-Host "3. Buka browser dan akses: https://qr-drive.uk" -ForegroundColor White
    Write-Host "4. Website seharusnya langsung bisa diakses!" -ForegroundColor White
    Write-Host ""
    Write-Host "Access URLs:" -ForegroundColor Cyan
    Write-Host "  - Public: https://qr-drive.uk" -ForegroundColor White
    Write-Host "  - Local:  http://localhost:8947" -ForegroundColor White
}
else {
    Write-Host "✗ Ada masalah dengan konfigurasi!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Action yang perlu dilakukan:" -ForegroundColor Yellow
    Write-Host "1. Periksa error messages di atas" -ForegroundColor White
    Write-Host "2. Pastikan semua service dalam status Running" -ForegroundColor White
    Write-Host "3. Untuk Cloudflare Tunnel, jalankan: .\fix-cloudflare-tunnel.ps1" -ForegroundColor White
    Write-Host "4. Jalankan script ini lagi untuk verifikasi" -ForegroundColor White
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

# Create monitoring script
Write-Host "Membuat script monitoring..." -ForegroundColor Yellow

$monitorScript = @'
# Hunt Map Service Monitor
# Otomatis restart service jika berhenti

$services = @("huntmapgenerator.exe", "CloudflaredTunnel")

Write-Host "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - Hunt Map Monitor Started" -ForegroundColor Green

while ($true) {
    foreach ($serviceName in $services) {
        $service = Get-Service -Name $serviceName -ErrorAction SilentlyContinue
        
        if ($service -and $service.Status -ne "Running") {
            Write-Host "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - $serviceName stopped! Restarting..." -ForegroundColor Yellow
            
            try {
                Start-Service -Name $serviceName
                Start-Sleep -Seconds 3
                
                $service = Get-Service -Name $serviceName
                if ($service.Status -eq "Running") {
                    Write-Host "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - $serviceName restarted successfully!" -ForegroundColor Green
                }
            }
            catch {
                Write-Host "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') - Failed to restart $serviceName`: $_" -ForegroundColor Red
            }
        }
    }
    
    Start-Sleep -Seconds 60
}
'@

$monitorScript | Out-File -FilePath "monitor-services.ps1" -Encoding UTF8 -Force
Write-Host "✓ Script monitoring dibuat: monitor-services.ps1" -ForegroundColor Green

Write-Host ""
Write-Host "Optional: Jalankan monitor di background untuk auto-restart:" -ForegroundColor Cyan
Write-Host "Start-Process powershell -ArgumentList '-File monitor-services.ps1' -WindowStyle Hidden" -ForegroundColor Gray

Write-Host ""
pause
