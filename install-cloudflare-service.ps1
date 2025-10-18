# Install Cloudflare Tunnel as Windows Service
# Tunnel: Hunt-maps (656f9ed3-133e-46b3-8ac9-476110db20f4)

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  CLOUDFLARE TUNNEL SERVICE INSTALLER" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "❌ Script harus dijalankan sebagai Administrator!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Cara menjalankan:" -ForegroundColor Yellow
    Write-Host "1. Klik kanan PowerShell" -ForegroundColor Yellow
    Write-Host "2. Pilih 'Run as Administrator'" -ForegroundColor Yellow
    Write-Host "3. cd C:\Projects\hunt-map-app" -ForegroundColor Yellow
    Write-Host "4. .\install-cloudflare-service.ps1" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[1/6] Finding cloudflared.exe..." -ForegroundColor Yellow

$cloudflaredPath = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source

if (-not $cloudflaredPath) {
    Write-Host "❌ cloudflared.exe not found!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please install Cloudflare Tunnel first:" -ForegroundColor Yellow
    Write-Host "   winget install --id Cloudflare.cloudflared" -ForegroundColor White
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "✅ Found: $cloudflaredPath" -ForegroundColor Green
Write-Host ""

Write-Host "[2/6] Stopping existing cloudflared processes..." -ForegroundColor Yellow
Get-Process -Name cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
Write-Host "✅ Stopped" -ForegroundColor Green
Write-Host ""

Write-Host "[3/6] Removing existing Cloudflare services..." -ForegroundColor Yellow
$existingServices = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"}
if ($existingServices) {
    foreach ($svc in $existingServices) {
        Write-Host "   Stopping: $($svc.Name)" -ForegroundColor Gray
        Stop-Service -Name $svc.Name -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1
        Write-Host "   Removing: $($svc.Name)" -ForegroundColor Gray
        & sc.exe delete $svc.Name | Out-Null
    }
}
Write-Host "✅ Cleaned up" -ForegroundColor Green
Write-Host ""

Write-Host "[4/6] Installing Cloudflare Tunnel service..." -ForegroundColor Yellow
Write-Host "   Tunnel: Hunt-maps" -ForegroundColor Gray
Write-Host "   ID: 656f9ed3-133e-46b3-8ac9-476110db20f4" -ForegroundColor Gray

# Token untuk service install
$token = "eyJhIjoiM2E3MjAyYzkxMTJkYzM2YTA0YWMzN2IyNDg4ZWY4Y2EiLCJ0IjoiNjU2ZjllZDMtMTMzZS00NmIzLThhYzktNDc2MTEwZGIyMGY0IiwicyI6Ik5EVTVNekZrTjJJdFpqSTBZeTAwWWpZMUxXSXlPREl0Wm1aa1pHVXdPV05sTkRCbSJ9"

# Install service
try {
    $installCmd = "& `"$cloudflaredPath`" service install $token"
    Invoke-Expression $installCmd
    Write-Host "✅ Service installed" -ForegroundColor Green
} catch {
    Write-Host "❌ Failed to install service: $($_.Exception.Message)" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host ""
Write-Host "[5/6] Configuring service for auto-start..." -ForegroundColor Yellow

# Find the service (name varies)
$cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*" -or $_.DisplayName -like "*cloudflare*"} | Select-Object -First 1

if ($cloudflareService) {
    Write-Host "   Service found: $($cloudflareService.Name)" -ForegroundColor Gray
    
    # Set to automatic
    Set-Service -Name $cloudflareService.Name -StartupType Automatic
    Write-Host "✅ Set to Automatic startup" -ForegroundColor Green
} else {
    Write-Host "⚠️  Service not found, checking manually..." -ForegroundColor Yellow
    Start-Sleep -Seconds 2
    $cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1
}

Write-Host ""
Write-Host "[6/6] Starting service..." -ForegroundColor Yellow

if ($cloudflareService) {
    try {
        Start-Service -Name $cloudflareService.Name
        Start-Sleep -Seconds 3
        
        $status = Get-Service -Name $cloudflareService.Name
        if ($status.Status -eq "Running") {
            Write-Host "✅ Service started successfully!" -ForegroundColor Green
        } else {
            Write-Host "⚠️  Service status: $($status.Status)" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "⚠️  Failed to start: $($_.Exception.Message)" -ForegroundColor Yellow
    }
} else {
    Write-Host "❌ Cannot find service to start" -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  INSTALLATION COMPLETE" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

Write-Host "📊 Service Status:" -ForegroundColor Cyan
if ($cloudflareService) {
    $finalStatus = Get-Service -Name $cloudflareService.Name
    Write-Host "   Name: $($finalStatus.Name)" -ForegroundColor White
    Write-Host "   Display: $($finalStatus.DisplayName)" -ForegroundColor White
    Write-Host "   Status: $($finalStatus.Status)" -ForegroundColor White
    Write-Host "   StartType: $($finalStatus.StartType)" -ForegroundColor White
}

Write-Host ""
Write-Host "🌐 Access URLs:" -ForegroundColor Cyan
Write-Host "   Local: http://localhost:8947" -ForegroundColor White
Write-Host "   Public: https://qr-drive.uk" -ForegroundColor White

Write-Host ""
Write-Host "🔍 Verify installation:" -ForegroundColor Yellow
Write-Host "   .\test-tunnel.ps1" -ForegroundColor White

Write-Host ""
Read-Host "Press Enter to exit"
