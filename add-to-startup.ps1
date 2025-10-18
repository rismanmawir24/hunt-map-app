# ===========================================
# Add Hunt Map to Windows Startup
# ===========================================
# This script adds Hunt Map server to Windows
# startup so it runs automatically when you
# login to Windows
# ===========================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ADD TO WINDOWS STARTUP" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Paths
$projectPath = "C:\Projects\hunt-map-app"
$startScriptPath = Join-Path $projectPath "start-server.ps1"
$startupFolder = [Environment]::GetFolderPath("Startup")

# Check if start script exists
if (-not (Test-Path $startScriptPath)) {
    Write-Host "❌ Start script not found: $startScriptPath" -ForegroundColor Red
    Write-Host "   Please make sure start-server.ps1 exists" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "✅ Start script found: $startScriptPath" -ForegroundColor Green
Write-Host "✅ Startup folder: $startupFolder" -ForegroundColor Green
Write-Host ""

# Create VBS script to run PowerShell hidden
$vbsScriptPath = Join-Path $startupFolder "HuntMapStarter.vbs"
$vbsContent = @"
Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "powershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -File ""$startScriptPath""", 0, False
Set WshShell = Nothing
"@

Write-Host "Creating startup script..." -ForegroundColor Yellow
$vbsContent | Out-File -FilePath $vbsScriptPath -Encoding ASCII

if (Test-Path $vbsScriptPath) {
    Write-Host "✅ Startup script created!" -ForegroundColor Green
    Write-Host "   Location: $vbsScriptPath" -ForegroundColor Gray
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "  SUCCESSFULLY ADDED TO STARTUP!" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "What happens now:" -ForegroundColor Cyan
    Write-Host "• Hunt Map will start automatically when you login to Windows" -ForegroundColor White
    Write-Host "• Server runs hidden in background" -ForegroundColor White
    Write-Host "• No console window will appear" -ForegroundColor White
    Write-Host "• Access app at http://localhost:8947" -ForegroundColor White
    Write-Host ""
    Write-Host "To test:" -ForegroundColor Cyan
    Write-Host "1. Logout and login again" -ForegroundColor White
    Write-Host "2. Wait 10-15 seconds" -ForegroundColor White
    Write-Host "3. Open browser to http://localhost:8947" -ForegroundColor White
    Write-Host ""
    Write-Host "To remove from startup:" -ForegroundColor Cyan
    Write-Host "  Delete: $vbsScriptPath" -ForegroundColor Gray
    Write-Host ""
    Write-Host "To manually start now:" -ForegroundColor Cyan
    Write-Host "  Run: .\start-server.ps1" -ForegroundColor Gray
    Write-Host ""
} else {
    Write-Host "❌ Failed to create startup script" -ForegroundColor Red
    Write-Host ""
}

Read-Host "Press Enter to exit"
