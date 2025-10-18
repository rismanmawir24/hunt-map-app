# Install Cloudflare Tunnel dengan Tunnel ID
# Run as Administrator

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  CLOUDFLARE TUNNEL - ALTERNATIVE SETUP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "❌ Script harus dijalankan sebagai Administrator!" -ForegroundColor Red
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[1/4] Finding cloudflared.exe..." -ForegroundColor Yellow

$cloudflaredPath = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source

if (-not $cloudflaredPath) {
    Write-Host "❌ cloudflared.exe not found!" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Found: $cloudflaredPath" -ForegroundColor Green
Write-Host ""

Write-Host "[2/4] Stopping existing services..." -ForegroundColor Yellow

# Stop any running cloudflared processes
Get-Process -Name cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

# Stop and remove existing services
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

Write-Host "[3/4] Installing service with token..." -ForegroundColor Yellow

$token = "eyJhIjoiM2E3MjAyYzkxMTJkYzM2YTA0YWMzN2IyNDg4ZWY4Y2EiLCJ0IjoiNjU2ZjllZDMtMTMzZS00NmIzLThhYzktNDc2MTEwZGIyMGY0IiwicyI6IlpUSTBPV0ZsTnpBdFpUQXhZaTAwTkRBNUxUaGtOekV0TldZek9HVmpaalprWmpkbCJ9"

try {
    Write-Host "   Installing service..." -ForegroundColor Cyan
    
    # Run installation
    $installOutput = & $cloudflaredPath service install $token 2>&1
    
    Write-Host "   Installation output:" -ForegroundColor Gray
    Write-Host "   $installOutput" -ForegroundColor DarkGray
    
    Start-Sleep -Seconds 3
    
    # Find new service
    $cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1
    
    if ($cloudflareService) {
        Write-Host "✅ Service created: $($cloudflareService.Name)" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Service may have been created but not detected yet" -ForegroundColor Yellow
        Write-Host "   Checking again..." -ForegroundColor Gray
        Start-Sleep -Seconds 2
        $cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1
    }
    
} catch {
    Write-Host "⚠️  Installation error: $_" -ForegroundColor Yellow
    Write-Host "   Continuing with configuration..." -ForegroundColor Gray
}

Write-Host ""
Write-Host "[4/4] Configuring and starting service..." -ForegroundColor Yellow

$cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1

if ($cloudflareService) {
    Write-Host "   Service: $($cloudflareService.Name)" -ForegroundColor Cyan
    
    # Set to automatic
    Write-Host "   Setting to Automatic..." -ForegroundColor Gray
    Set-Service -Name $cloudflareService.Name -StartupType Automatic
    
    # Start service
    Write-Host "   Starting service..." -ForegroundColor Gray
    try {
        Start-Service -Name $cloudflareService.Name -ErrorAction Stop
        Start-Sleep -Seconds 5
        
        # Check status
        $cloudflareService = Get-Service -Name $cloudflareService.Name
        
        if ($cloudflareService.Status -eq "Running") {
            Write-Host "✅ Service is Running!" -ForegroundColor Green
        } else {
            Write-Host "⚠️  Service status: $($cloudflareService.Status)" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "⚠️  Could not start service: $_" -ForegroundColor Yellow
    }
    
} else {
    Write-Host "❌ No Cloudflare service found after installation" -ForegroundColor Red
    Write-Host ""
    Write-Host "Troubleshooting options:" -ForegroundColor Yellow
    Write-Host "1. Check if cloudflared is in PATH" -ForegroundColor White
    Write-Host "2. Try running: cloudflared tunnel login" -ForegroundColor White
    Write-Host "3. Create tunnel manually and try again" -ForegroundColor White
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Testing Connectivity" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Test local
Write-Host "Local endpoint test..." -ForegroundColor Yellow
try {
    $local = Invoke-WebRequest -Uri "http://localhost:8947/ping" -UseBasicParsing -TimeoutSec 5
    Write-Host "✅ http://localhost:8947" -ForegroundColor Green
} catch {
    Write-Host "❌ Local endpoint not responding" -ForegroundColor Red
}

Write-Host ""

# Test public
Write-Host "Public endpoint test (waiting 10 seconds)..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

try {
    $public = Invoke-WebRequest -Uri "https://qr-drive.uk/ping" -UseBasicParsing -TimeoutSec 15
    Write-Host "✅ https://qr-drive.uk" -ForegroundColor Green
    Write-Host ""
    Write-Host "🎉 TUNNEL IS WORKING!" -ForegroundColor Green
} catch {
    Write-Host "⚠️  https://qr-drive.uk - Not responding yet" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "This is normal. Tunnel may need more time to connect." -ForegroundColor Gray
    Write-Host "Wait 1-2 minutes and test again:" -ForegroundColor Gray
    Write-Host "   curl https://qr-drive.uk/ping" -ForegroundColor White
}

Write-Host ""

if ($cloudflareService) {
    Write-Host "Service Details:" -ForegroundColor Cyan
    Write-Host "   Name: $($cloudflareService.Name)" -ForegroundColor White
    Write-Host "   Status: $($cloudflareService.Status)" -ForegroundColor White
    Write-Host "   StartType: Automatic" -ForegroundColor White
}

Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Run: .\test-tunnel.ps1 (to verify)" -ForegroundColor White
Write-Host "2. Run: .\check-services.ps1 (to see all services)" -ForegroundColor White
Write-Host "3. Test: curl https://qr-drive.uk/ping" -ForegroundColor White
Write-Host ""

Read-Host "Press Enter to exit"
