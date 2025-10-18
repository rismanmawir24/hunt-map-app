# ===========================================
# Hunt Map App - Simple Auto-Start Script
# ===========================================
# This script starts the Hunt Map server
# Can be added to Windows Startup folder
# ===========================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  HUNT MAP APP - AUTO START" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Configuration
$projectPath = "C:\Projects\hunt-map-app"
$serverFile = "server.js"
$port = 8947

# Check if project exists
if (-not (Test-Path $projectPath)) {
    Write-Host "❌ Project path not found: $projectPath" -ForegroundColor Red
    Write-Host "   Please update the `$projectPath variable in this script" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

# Check if server.js exists
$serverPath = Join-Path $projectPath $serverFile
if (-not (Test-Path $serverPath)) {
    Write-Host "❌ Server file not found: $serverPath" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

# Check if Node.js is installed
$nodeVersion = node --version 2>$null
if (-not $nodeVersion) {
    Write-Host "❌ Node.js is not installed or not in PATH" -ForegroundColor Red
    Write-Host "   Please install Node.js from https://nodejs.org" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
Write-Host "✅ Project path: $projectPath" -ForegroundColor Green
Write-Host ""

# Check if server is already running
Write-Host "Checking if server is already running..." -ForegroundColor Yellow
$existingProcess = Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object {
    $_.Path -and (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue).OwningProcess -eq $_.Id
}

if ($existingProcess) {
    Write-Host "⚠️  Server is already running on port $port" -ForegroundColor Yellow
    Write-Host "   Process ID: $($existingProcess.Id)" -ForegroundColor Gray
    Write-Host "   Start Time: $($existingProcess.StartTime)" -ForegroundColor Gray
    Write-Host ""
    
    $response = Read-Host "Do you want to restart the server? (y/n)"
    if ($response -eq 'y') {
        Write-Host "Stopping existing server..." -ForegroundColor Yellow
        Stop-Process -Id $existingProcess.Id -Force
        Start-Sleep -Seconds 2
        Write-Host "✅ Existing server stopped" -ForegroundColor Green
    } else {
        Write-Host "Keeping existing server running" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "Access the app at: http://localhost:$port" -ForegroundColor Green
        Read-Host "Press Enter to exit"
        exit 0
    }
}

# Change to project directory
Set-Location $projectPath

# Start server in background
Write-Host ""
Write-Host "Starting Hunt Map server..." -ForegroundColor Yellow
Write-Host ""

# Create a hidden PowerShell window to run the server
$startInfo = New-Object System.Diagnostics.ProcessStartInfo
$startInfo.FileName = "node"
$startInfo.Arguments = $serverFile
$startInfo.WorkingDirectory = $projectPath
$startInfo.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
$startInfo.CreateNoWindow = $true

$process = [System.Diagnostics.Process]::Start($startInfo)

if ($process) {
    Write-Host "✅ Server started successfully!" -ForegroundColor Green
    Write-Host "   Process ID: $($process.Id)" -ForegroundColor Gray
    Write-Host ""
    
    # Wait a moment for server to initialize
    Write-Host "Waiting for server to initialize..." -ForegroundColor Yellow
    Start-Sleep -Seconds 3
    
    # Test if server is responding
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:$port" -UseBasicParsing -TimeoutSec 5 -ErrorAction Stop
        Write-Host "✅ Server is responding!" -ForegroundColor Green
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host "  SERVER IS RUNNING!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Access URLs:" -ForegroundColor Cyan
        Write-Host "• Main App:  http://localhost:$port" -ForegroundColor White
        Write-Host "• Gallery:   http://localhost:$port/galery" -ForegroundColor White
        Write-Host "• Admin:     http://localhost:$port/admin.html" -ForegroundColor White
        Write-Host ""
        Write-Host "To stop the server:" -ForegroundColor Cyan
        Write-Host "  Get-Process -Id $($process.Id) | Stop-Process -Force" -ForegroundColor Gray
        Write-Host ""
    } catch {
        Write-Host "⚠️  Server started but not responding yet" -ForegroundColor Yellow
        Write-Host "   Please wait a moment and try accessing http://localhost:$port" -ForegroundColor Yellow
        Write-Host ""
    }
} else {
    Write-Host "❌ Failed to start server" -ForegroundColor Red
    Write-Host ""
}

Write-Host "This window will close in 10 seconds..." -ForegroundColor Gray
Start-Sleep -Seconds 10
