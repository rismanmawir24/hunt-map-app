# Restart Hunt Map Generator Service
Write-Host "Restarting Hunt Map Generator service..." -ForegroundColor Cyan

# Stop service
Write-Host "Stopping service..." -ForegroundColor Yellow
Stop-Service -Name "huntmapgenerator.exe" -Force -ErrorAction SilentlyContinue

Start-Sleep -Seconds 2

# Start service
Write-Host "Starting service..." -ForegroundColor Yellow
Start-Service -Name "huntmapgenerator.exe"

Start-Sleep -Seconds 2

# Check status
$service = Get-Service -Name "huntmapgenerator.exe"
if ($service.Status -eq "Running") {
    Write-Host "✅ Service restarted successfully!" -ForegroundColor Green
    Write-Host "Service Status: $($service.Status)" -ForegroundColor Green
} else {
    Write-Host "❌ Service failed to start!" -ForegroundColor Red
    Write-Host "Service Status: $($service.Status)" -ForegroundColor Red
}

Write-Host "`nPress any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
