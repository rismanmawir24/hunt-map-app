# Check Puppeteer Chrome Installation
# Script untuk memeriksa instalasi Chrome untuk Puppeteer

Write-Host "🔍 Checking Puppeteer Chrome Installation..." -ForegroundColor Cyan
Write-Host ""

# Change to project directory
Set-Location $PSScriptRoot

# 1. Check local cache
Write-Host "1️⃣ Checking local Puppeteer cache..." -ForegroundColor Yellow
$localCache = Join-Path $PSScriptRoot ".cache\puppeteer"
if (Test-Path $localCache) {
    Write-Host "   ✅ Local cache directory exists: $localCache" -ForegroundColor Green
    $chromeInstalls = Get-ChildItem $localCache -Directory -Recurse -Depth 3 | Where-Object { $_.Name -like "chrome*" -or $_.Name -like "*chrome.exe" }
    if ($chromeInstalls) {
        Write-Host "   ✅ Chrome installations found:" -ForegroundColor Green
        $chromeInstalls | ForEach-Object {
            Write-Host "      - $($_.FullName)" -ForegroundColor Gray
        }
    } else {
        Write-Host "   ⚠️ No Chrome installation found in cache" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ❌ Local cache directory not found" -ForegroundColor Red
}

Write-Host ""

# 2. Check system Chrome installations
Write-Host "2️⃣ Checking system Chrome installations..." -ForegroundColor Yellow
$systemPaths = @(
    "C:\Program Files\Google\Chrome\Application\chrome.exe",
    "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)

$foundSystem = $false
foreach ($chromePath in $systemPaths) {
    if (Test-Path $chromePath) {
        Write-Host "   ✅ Found: $chromePath" -ForegroundColor Green
        $foundSystem = $true
        
        # Get version
        try {
            $version = (Get-Item $chromePath).VersionInfo.FileVersion
            Write-Host "      Version: $version" -ForegroundColor Gray
        } catch {
            Write-Host "      Version: Unable to read" -ForegroundColor Gray
        }
    }
}

if (-not $foundSystem) {
    Write-Host "   ❌ No system Chrome installation found" -ForegroundColor Red
}

Write-Host ""

# 3. Check environment variables
Write-Host "3️⃣ Checking environment variables..." -ForegroundColor Yellow
if ($env:PUPPETEER_CACHE_DIR) {
    Write-Host "   ✅ PUPPETEER_CACHE_DIR: $env:PUPPETEER_CACHE_DIR" -ForegroundColor Green
} else {
    Write-Host "   ⚠️ PUPPETEER_CACHE_DIR not set" -ForegroundColor Yellow
}

if ($env:PUPPETEER_EXECUTABLE_PATH) {
    Write-Host "   ✅ PUPPETEER_EXECUTABLE_PATH: $env:PUPPETEER_EXECUTABLE_PATH" -ForegroundColor Green
} else {
    Write-Host "   ℹ️ PUPPETEER_EXECUTABLE_PATH not set (optional)" -ForegroundColor Gray
}

Write-Host ""

# 4. Summary and recommendations
Write-Host "📊 Summary:" -ForegroundColor Cyan
Write-Host ""

if ($foundSystem -or (Test-Path $localCache)) {
    Write-Host "✅ Chrome is available for Puppeteer!" -ForegroundColor Green
    Write-Host ""
    Write-Host "You can start the server now:" -ForegroundColor Yellow
    Write-Host "   node server.js" -ForegroundColor White
} else {
    Write-Host "❌ Chrome not found!" -ForegroundColor Red
    Write-Host ""
    Write-Host "To fix this, run:" -ForegroundColor Yellow
    Write-Host "   .\install-chrome.ps1" -ForegroundColor White
    Write-Host ""
    Write-Host "Or install Chrome manually:" -ForegroundColor Yellow
    Write-Host "   https://www.google.com/chrome/" -ForegroundColor White
}

Write-Host ""
Write-Host "Press any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
