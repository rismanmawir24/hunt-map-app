# Script untuk memperbaiki Cloudflare Tunnel Error 1033
# Dibuat: 16 Oktober 2025

Write-Host "=== CLOUDFLARE TUNNEL FIX SCRIPT ===" -ForegroundColor Cyan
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
    Write-Host "4. Jalankan: .\fix-cloudflare-tunnel.ps1" -ForegroundColor White
    Write-Host ""
    pause
    exit 1
}

Write-Host "Memeriksa instalasi cloudflared..." -ForegroundColor Yellow

# Check if cloudflared is installed
$cloudflaredPath = $null
$possiblePaths = @(
    "C:\Program Files\cloudflared\cloudflared.exe",
    "C:\Program Files (x86)\cloudflared\cloudflared.exe",
    "$env:ProgramData\cloudflared\cloudflared.exe",
    "$env:LOCALAPPDATA\cloudflared\cloudflared.exe"
)

foreach ($path in $possiblePaths) {
    if (Test-Path $path) {
        $cloudflaredPath = $path
        Write-Host "✓ Cloudflared ditemukan: $cloudflaredPath" -ForegroundColor Green
        break
    }
}

if (-not $cloudflaredPath) {
    # Try to find in PATH
    $cloudflaredCmd = Get-Command cloudflared -ErrorAction SilentlyContinue
    if ($cloudflaredCmd) {
        $cloudflaredPath = $cloudflaredCmd.Source
        Write-Host "✓ Cloudflared ditemukan di PATH: $cloudflaredPath" -ForegroundColor Green
    }
}

if (-not $cloudflaredPath) {
    Write-Host "✗ Cloudflared tidak ditemukan!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Silakan install Cloudflare Tunnel terlebih dahulu:" -ForegroundColor Yellow
    Write-Host "1. Download: https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -ForegroundColor White
    Write-Host "2. Rename menjadi: cloudflared.exe" -ForegroundColor White
    Write-Host "3. Pindahkan ke: C:\Program Files\cloudflared\" -ForegroundColor White
    Write-Host ""
    pause
    exit 1
}

Write-Host ""
Write-Host "Memeriksa service Cloudflare Tunnel..." -ForegroundColor Yellow

# Check tunnel service
$service = Get-Service -Name "CloudflaredTunnel" -ErrorAction SilentlyContinue

if (-not $service) {
    Write-Host "✗ Service CloudflaredTunnel tidak ditemukan!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Membuat service baru..." -ForegroundColor Yellow
    
    # Install tunnel as service
    $tunnelId = "656f9ed3-133e-46b3-8ac9-476110db20f4"
    $configPath = "C:\Projects\hunt-map-app\cloudflared-config.yml"
    
    try {
        & $cloudflaredPath service install --config=$configPath
        Write-Host "✓ Service berhasil dibuat!" -ForegroundColor Green
        $service = Get-Service -Name "CloudflaredTunnel"
    }
    catch {
        Write-Host "✗ Error membuat service: $_" -ForegroundColor Red
        Write-Host ""
        Write-Host "Mencoba cara alternatif..." -ForegroundColor Yellow
        
        # Try alternative: run tunnel in background
        Write-Host "Menjalankan tunnel di background..." -ForegroundColor Yellow
        Start-Process -FilePath $cloudflaredPath -ArgumentList "tunnel --config $configPath run" -WindowStyle Hidden
        Write-Host "✓ Tunnel berjalan di background" -ForegroundColor Green
        Write-Host ""
        Write-Host "Test tunnel dengan membuka: https://qr-drive.uk" -ForegroundColor Cyan
        pause
        exit 0
    }
}
else {
    Write-Host "✓ Service CloudflaredTunnel ditemukan" -ForegroundColor Green
}

Write-Host ""
Write-Host "Memeriksa status service..." -ForegroundColor Yellow
Write-Host "Status: $($service.Status)" -ForegroundColor White
Write-Host "StartType: $($service.StartType)" -ForegroundColor White

# Stop service if running
if ($service.Status -eq "Running") {
    Write-Host ""
    Write-Host "Menghentikan service..." -ForegroundColor Yellow
    Stop-Service -Name "CloudflaredTunnel" -Force
    Start-Sleep -Seconds 2
    Write-Host "✓ Service dihentikan" -ForegroundColor Green
}

# Set service to Automatic startup
Write-Host ""
Write-Host "Mengatur service ke Automatic startup..." -ForegroundColor Yellow
Set-Service -Name "CloudflaredTunnel" -StartupType Automatic
Write-Host "✓ StartupType diatur ke Automatic" -ForegroundColor Green

# Start service
Write-Host ""
Write-Host "Memulai service..." -ForegroundColor Yellow
try {
    Start-Service -Name "CloudflaredTunnel"
    Start-Sleep -Seconds 3
    
    $service = Get-Service -Name "CloudflaredTunnel"
    if ($service.Status -eq "Running") {
        Write-Host "✓ Service berhasil dijalankan!" -ForegroundColor Green
    }
    else {
        Write-Host "✗ Service gagal start. Status: $($service.Status)" -ForegroundColor Red
        
        # Try running tunnel directly
        Write-Host ""
        Write-Host "Mencoba cara alternatif: menjalankan tunnel langsung..." -ForegroundColor Yellow
        $configPath = "C:\Projects\hunt-map-app\cloudflared-config.yml"
        Start-Process -FilePath $cloudflaredPath -ArgumentList "tunnel --config $configPath run" -WindowStyle Hidden
        Write-Host "✓ Tunnel berjalan di background" -ForegroundColor Green
    }
}
catch {
    Write-Host "✗ Error starting service: $_" -ForegroundColor Red
    
    # Try running tunnel directly as fallback
    Write-Host ""
    Write-Host "Mencoba cara alternatif: menjalankan tunnel langsung..." -ForegroundColor Yellow
    $configPath = "C:\Projects\hunt-map-app\cloudflared-config.yml"
    Start-Process -FilePath $cloudflaredPath -ArgumentList "tunnel --config $configPath run" -WindowStyle Hidden
    Write-Host "✓ Tunnel berjalan di background" -ForegroundColor Green
}

Write-Host ""
Write-Host "=== STATUS AKHIR ===" -ForegroundColor Cyan
Write-Host ""

# Check server
Write-Host "Memeriksa server lokal..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8947" -TimeoutSec 5 -UseBasicParsing
    Write-Host "✓ Server lokal running (Status: $($response.StatusCode))" -ForegroundColor Green
}
catch {
    Write-Host "✗ Server lokal tidak merespon!" -ForegroundColor Red
    Write-Host "  Pastikan server.js berjalan dengan perintah: node server.js" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Tunggu 10 detik untuk tunnel terhubung..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

Write-Host ""
Write-Host "Testing koneksi ke https://qr-drive.uk..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "https://qr-drive.uk" -TimeoutSec 10 -UseBasicParsing
    Write-Host "✓ Tunnel berhasil terhubung! (Status: $($response.StatusCode))" -ForegroundColor Green
    Write-Host ""
    Write-Host "Website dapat diakses di:" -ForegroundColor Cyan
    Write-Host "  https://qr-drive.uk" -ForegroundColor White
    Write-Host "  http://localhost:8947" -ForegroundColor White
}
catch {
    Write-Host "✗ Tunnel masih belum terhubung" -ForegroundColor Red
    Write-Host ""
    Write-Host "Troubleshooting:" -ForegroundColor Yellow
    Write-Host "1. Tunggu 30 detik lagi, lalu coba akses https://qr-drive.uk" -ForegroundColor White
    Write-Host "2. Cek logs dengan perintah:" -ForegroundColor White
    Write-Host "   Get-EventLog -LogName Application -Source CloudflaredTunnel -Newest 10" -ForegroundColor Gray
    Write-Host "3. Atau jalankan tunnel manual untuk lihat error:" -ForegroundColor White
    Write-Host "   cloudflared tunnel --config cloudflared-config.yml run" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Jika masih error, kemungkinan:" -ForegroundColor Yellow
    Write-Host "- Credentials file hilang atau tidak valid" -ForegroundColor White
    Write-Host "- Tunnel tidak terdaftar di Cloudflare Dashboard" -ForegroundColor White
    Write-Host "- Port 8947 tidak dapat diakses" -ForegroundColor White
}

Write-Host ""
Write-Host "=== SELESAI ===" -ForegroundColor Cyan
Write-Host ""
pause
