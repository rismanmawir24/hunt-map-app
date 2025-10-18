# Auto-generated startup check script
$services = @("huntmapgenerator.exe", "huntmapcontrolpanel.exe", "CloudflaredTunnel")

Write-Host "=== Hunt Map Services Status ===" -ForegroundColor Cyan
foreach ($svcName in $services) {
    if ([string]::IsNullOrEmpty($svcName)) { continue }
    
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
