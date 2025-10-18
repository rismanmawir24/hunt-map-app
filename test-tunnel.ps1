# Test Cloudflare Tunnel Connectivity

Write-Host ""
Write-Host "=== Cloudflare Tunnel Status Check ===" -ForegroundColor Cyan
Write-Host ""

# Check service
Write-Host "[1/3] Checking Cloudflare service..." -ForegroundColor Yellow
$cloudflareService = Get-Service -ErrorAction SilentlyContinue | Where-Object {$_.Name -like "*cloudflare*"} | Select-Object -First 1

if ($cloudflareService) {
    if ($cloudflareService.Status -eq "Running") {
        Write-Host "✅ Service: $($cloudflareService.DisplayName)" -ForegroundColor Green
        Write-Host "   Status: Running" -ForegroundColor Gray
        Write-Host "   Name: $($cloudflareService.Name)" -ForegroundColor Gray
    } else {
        Write-Host "⚠️  Service: $($cloudflareService.DisplayName)" -ForegroundColor Yellow
        Write-Host "   Status: $($cloudflareService.Status)" -ForegroundColor Red
        Write-Host ""
        Write-Host "Attempting to start service..." -ForegroundColor Yellow
        Start-Service -Name $cloudflareService.Name
        Start-Sleep -Seconds 5
        $cloudflareService = Get-Service -Name $cloudflareService.Name
        Write-Host "New Status: $($cloudflareService.Status)" -ForegroundColor $(if ($cloudflareService.Status -eq "Running") { "Green" } else { "Red" })
    }
} else {
    Write-Host "❌ Cloudflare service not found!" -ForegroundColor Red
    Write-Host "   Run: .\install-cloudflare-tunnel.ps1 (as Administrator)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[2/3] Testing local endpoint..." -ForegroundColor Yellow

try {
    $local = Invoke-WebRequest -Uri "http://localhost:8947/ping" -UseBasicParsing -TimeoutSec 5
    $data = $local.Content | ConvertFrom-Json
    Write-Host "✅ Local endpoint responding" -ForegroundColor Green
    Write-Host "   URL: http://localhost:8947" -ForegroundColor Gray
    Write-Host "   Timestamp: $($data.timestamp)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Local endpoint not responding" -ForegroundColor Red
    Write-Host "   Make sure Hunt Map Generator service is running" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "[3/3] Testing public endpoint..." -ForegroundColor Yellow

try {
    $public = Invoke-WebRequest -Uri "https://qr-drive.uk/ping" -UseBasicParsing -TimeoutSec 10
    $data = $public.Content | ConvertFrom-Json
    Write-Host "✅ Public endpoint responding" -ForegroundColor Green
    Write-Host "   URL: https://qr-drive.uk" -ForegroundColor Gray
    Write-Host "   Timestamp: $($data.timestamp)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "🎉 Cloudflare Tunnel is working!" -ForegroundColor Green
} catch {
    Write-Host "⚠️  Public endpoint not responding" -ForegroundColor Yellow
    Write-Host "   This could mean:" -ForegroundColor Gray
    Write-Host "   1. Tunnel is still connecting (wait 30 seconds)" -ForegroundColor Gray
    Write-Host "   2. DNS not propagated yet" -ForegroundColor Gray
    Write-Host "   3. Service not running properly" -ForegroundColor Gray
    Write-Host ""
    Write-Host "   Try again in a moment: curl https://qr-drive.uk/ping" -ForegroundColor Yellow
}

Write-Host ""
