# ==========================================
# Install & Setup Auto-Start Services
# Hunt Map Generator + Cloudflare Tunnel
# ==========================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  AUTO-START SETUP FOR HUNT MAP APP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$ErrorActionPreference = "Stop"

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "❌ Script harus dijalankan sebagai Administrator!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Cara menjalankan:" -ForegroundColor Yellow
    Write-Host "1. Klik kanan PowerShell" -ForegroundColor Yellow
    Write-Host "2. Pilih 'Run as Administrator'" -ForegroundColor Yellow
    Write-Host "3. cd C:\Projects\hunt-map-app" -ForegroundColor Yellow
    Write-Host "4. .\setup-auto-start.ps1" -ForegroundColor Yellow
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[1/5] Checking existing services..." -ForegroundColor Yellow
Write-Host ""

# Check Hunt Map Generator service
$huntMapService = Get-Service -Name "huntmapgenerator.exe" -ErrorAction SilentlyContinue

if ($huntMapService) {
    Write-Host "✅ Hunt Map Generator service found" -ForegroundColor Green
    Write-Host "   Status: $($huntMapService.Status)" -ForegroundColor Gray
    
    # Set to automatic start
    Write-Host "   Setting to Automatic start..." -ForegroundColor Gray
    Set-Service -Name "huntmapgenerator.exe" -StartupType Automatic
    
    # Start if not running
    if ($huntMapService.Status -ne "Running") {
        Write-Host "   Starting service..." -ForegroundColor Gray
        Start-Service -Name "huntmapgenerator.exe"
        Start-Sleep -Seconds 3
    }
    
    $huntMapService = Get-Service -Name "huntmapgenerator.exe"
    Write-Host "   ✅ Status: $($huntMapService.Status) | StartType: Automatic" -ForegroundColor Green
} else {
    Write-Host "⚠️  Hunt Map Generator service not found!" -ForegroundColor Red
    Write-Host "   Please run: npm run install-service" -ForegroundColor Yellow
}

Write-Host ""

# Check Hunt Map Control Panel service
$controlPanelService = Get-Service -Name "huntmapcontrolpanel.exe" -ErrorAction SilentlyContinue

if ($controlPanelService) {
    Write-Host "✅ Hunt Map Control Panel service found" -ForegroundColor Green
    Write-Host "   Status: $($controlPanelService.Status)" -ForegroundColor Gray
    
    # Set to automatic start
    Write-Host "   Setting to Automatic start..." -ForegroundColor Gray
    Set-Service -Name "huntmapcontrolpanel.exe" -StartupType Automatic
    
    # Start if not running
    if ($controlPanelService.Status -ne "Running") {
        Write-Host "   Starting service..." -ForegroundColor Gray
        Start-Service -Name "huntmapcontrolpanel.exe"
        Start-Sleep -Seconds 2
    }
    
    $controlPanelService = Get-Service -Name "huntmapcontrolpanel.exe"
    Write-Host "   ✅ Status: $($controlPanelService.Status) | StartType: Automatic" -ForegroundColor Green
}

Write-Host ""
Write-Host "[2/5] Setting up Cloudflare Tunnel..." -ForegroundColor Yellow
Write-Host ""

# Cloudflare token
$cloudflareToken = "eyJhIjoiM2E3MjAyYzkxMTJkYzM2YTA0YWMzN2IyNDg4ZWY4Y2EiLCJ0IjoiNjU2ZjllZDMtMTMzZS00NmIzLThhYzktNDc2MTEwZGIyMGY0IiwicyI6IlpUSTBPV0ZsTnpBdFpUQXhZaTAwTkRBNUxUaGtOekV0TldZek9HVmpaalprWmpkbCJ9"

# Check if cloudflared.exe exists
$cloudflaredPath = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
if (-not (Test-Path $cloudflaredPath)) {
    $cloudflaredPath = "C:\cloudflared\cloudflared.exe"
}

if (-not (Test-Path $cloudflaredPath)) {
    # Try to find in PATH
    $cloudflaredPath = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
}

if (-not $cloudflaredPath) {
    Write-Host "❌ cloudflared.exe not found!" -ForegroundColor Red
    Write-Host "   Please install Cloudflare Tunnel first" -ForegroundColor Yellow
    Write-Host "   Download: https://github.com/cloudflare/cloudflared/releases" -ForegroundColor Yellow
} else {
    Write-Host "✅ Found cloudflared.exe at: $cloudflaredPath" -ForegroundColor Green
    
    # Check existing Cloudflare services
    $cloudflareServices = Get-Service | Where-Object {$_.Name -like "*cloudflare*"}
    
    if ($cloudflareServices) {
        Write-Host ""
        Write-Host "Found existing Cloudflare services:" -ForegroundColor Cyan
        foreach ($svc in $cloudflareServices) {
            Write-Host "   - $($svc.Name): $($svc.Status)" -ForegroundColor Gray
            
            # Stop old services
            if ($svc.Status -eq "Running") {
                Write-Host "     Stopping..." -ForegroundColor Gray
                Stop-Service -Name $svc.Name -Force -ErrorAction SilentlyContinue
            }
            
            # Remove old services
            Write-Host "     Removing old service..." -ForegroundColor Gray
            & sc.exe delete $svc.Name | Out-Null
        }
    }
    
    Write-Host ""
    Write-Host "Installing new Cloudflare Tunnel service..." -ForegroundColor Cyan
    
    # Install service with token
    try {
        & $cloudflaredPath service install $cloudflareToken
        Start-Sleep -Seconds 2
        
        # Get the new service name
        $newCloudflareService = Get-Service | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1
        
        if ($newCloudflareService) {
            Write-Host "✅ Cloudflare Tunnel service installed: $($newCloudflareService.Name)" -ForegroundColor Green
            
            # Set to automatic start
            Set-Service -Name $newCloudflareService.Name -StartupType Automatic
            
            # Start service
            Start-Service -Name $newCloudflareService.Name
            Start-Sleep -Seconds 3
            
            $newCloudflareService = Get-Service -Name $newCloudflareService.Name
            Write-Host "   ✅ Status: $($newCloudflareService.Status) | StartType: Automatic" -ForegroundColor Green
        }
    } catch {
        Write-Host "❌ Failed to install Cloudflare service: $_" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "[3/5] Verifying services..." -ForegroundColor Yellow
Write-Host ""

# List all Hunt Map related services
$services = @(
    "huntmapgenerator.exe",
    "huntmapcontrolpanel.exe"
) + (Get-Service | Where-Object {$_.Name -like "*cloudflare*"}).Name

foreach ($svcName in $services) {
    $svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
    if ($svc) {
        $status = if ($svc.Status -eq "Running") { "✅" } else { "❌" }
        $startType = (Get-WmiObject -Class Win32_Service -Filter "Name='$($svc.Name)'").StartMode
        Write-Host "$status $($svc.DisplayName)" -ForegroundColor $(if ($svc.Status -eq "Running") { "Green" } else { "Red" })
        Write-Host "   Status: $($svc.Status) | StartType: $startType" -ForegroundColor Gray
    }
}

Write-Host ""
Write-Host "[4/5] Testing endpoints..." -ForegroundColor Yellow
Write-Host ""

Start-Sleep -Seconds 3

try {
    $response = Invoke-WebRequest -Uri "http://localhost:8947/ping" -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "✅ Hunt Map App is responding" -ForegroundColor Green
        Write-Host "   URL: http://localhost:8947" -ForegroundColor Gray
    }
} catch {
    Write-Host "⚠️  Hunt Map App not responding yet (may need a moment)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[5/5] Creating startup verification script..." -ForegroundColor Yellow
Write-Host ""

# Create startup check script
$startupCheckScript = @'
# Auto-generated startup check script
$services = @("huntmapgenerator.exe", "huntmapcontrolpanel.exe")
$services += (Get-Service | Where-Object {$_.Name -like "*cloudflare*"}).Name

Write-Host "=== Hunt Map Services Status ===" -ForegroundColor Cyan
foreach ($svcName in $services) {
    $svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
    if ($svc) {
        if ($svc.Status -eq "Running") {
            Write-Host "✅ $($svc.DisplayName): Running" -ForegroundColor Green
        } else {
            Write-Host "❌ $($svc.DisplayName): $($svc.Status)" -ForegroundColor Red
            Write-Host "   Attempting to start..." -ForegroundColor Yellow
            Start-Service -Name $svcName
        }
    }
}
'@

$startupCheckScript | Out-File -FilePath "C:\Projects\hunt-map-app\check-services.ps1" -Encoding UTF8
Write-Host "✅ Created check-services.ps1" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  ✅ AUTO-START SETUP COMPLETED!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Summary:" -ForegroundColor Cyan
Write-Host "• All services set to Automatic startup" -ForegroundColor White
Write-Host "• Services will start automatically when Windows boots" -ForegroundColor White
Write-Host "• No manual intervention needed after restart" -ForegroundColor White
Write-Host ""
Write-Host "Access URLs:" -ForegroundColor Cyan
Write-Host "• Local:  http://localhost:8947" -ForegroundColor White
Write-Host "• Public: https://qr-drive.uk" -ForegroundColor White
Write-Host ""
Write-Host "Useful Commands:" -ForegroundColor Cyan
Write-Host "• Check status:   .\check-services.ps1" -ForegroundColor White
Write-Host "• View services:  Get-Service | Where-Object {`$_.Name -like '*huntmap*' -or `$_.Name -like '*cloudflare*'}" -ForegroundColor White
Write-Host "• Test endpoint:  curl http://localhost:8947/ping" -ForegroundColor White
Write-Host ""
Write-Host "⚠️  IMPORTANT: Restart your computer to verify auto-start works!" -ForegroundColor Yellow
Write-Host ""

Read-Host "Press Enter to exit"
