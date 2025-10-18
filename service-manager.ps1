# PowerShell script untuk install Hunt Map sebagai Windows Service
# Jalankan sebagai Administrator

param(
    [Parameter(Mandatory=$false)]
    [string]$Action = "install"
)

$ServiceName = "HuntMapService"
$ServiceDisplayName = "Hunt Map Generator Service"  
$ServiceDescription = "Hunt Map Generator dengan Cloudflare Tunnel - Port 8947"
$AppPath = "C:\Projects\hunt-map-app"
$NodeExe = "node.exe"
$StartScript = "start-hidden.js"

function Install-Service {
    try {
        Write-Host "Installing Hunt Map Service..." -ForegroundColor Green
        
        # Cek apakah service sudah ada
        $existingService = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
        if ($existingService) {
            Write-Host "Service already exists. Removing first..." -ForegroundColor Yellow
            Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
            sc.exe delete $ServiceName
            Start-Sleep -Seconds 3
        }

        # Install service menggunakan sc.exe
        $binaryPath = "`"$NodeExe`" `"$AppPath\$StartScript`""
        
        sc.exe create $ServiceName binPath= $binaryPath start= auto DisplayName= $ServiceDisplayName
        
        if ($LASTEXITCODE -eq 0) {
            # Set description
            sc.exe description $ServiceName $ServiceDescription
            
            # Set service to restart on failure
            sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/20000
            
            Write-Host "✅ Service installed successfully!" -ForegroundColor Green
            Write-Host "Starting service..." -ForegroundColor Cyan
            
            Start-Service -Name $ServiceName
            
            $status = Get-Service -Name $ServiceName
            Write-Host "Service Status: $($status.Status)" -ForegroundColor Green
            
            Write-Host "`n🎉 Hunt Map Service berhasil diinstall!" -ForegroundColor Green
            Write-Host "📍 Port: 8947" -ForegroundColor Cyan  
            Write-Host "🌐 Domain: https://qr-drive.uk" -ForegroundColor Cyan
            Write-Host "🔧 Service Name: $ServiceName" -ForegroundColor Cyan
            
        } else {
            Write-Host "❌ Failed to install service" -ForegroundColor Red
        }
        
    } catch {
        Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

function Uninstall-Service {
    try {
        Write-Host "Uninstalling Hunt Map Service..." -ForegroundColor Yellow
        
        $service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
        if ($service) {
            Stop-Service -Name $ServiceName -Force
            sc.exe delete $ServiceName
            Write-Host "✅ Service uninstalled successfully!" -ForegroundColor Green
        } else {
            Write-Host "Service not found." -ForegroundColor Yellow
        }
        
    } catch {
        Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

function Get-ServiceStatus {
    try {
        $service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
        if ($service) {
            Write-Host "`n📊 Service Status:" -ForegroundColor Cyan
            Write-Host "Name: $($service.Name)" -ForegroundColor White
            Write-Host "Status: $($service.Status)" -ForegroundColor $(if($service.Status -eq 'Running'){'Green'}else{'Red'})
            Write-Host "StartType: $($service.StartType)" -ForegroundColor White
            
            # Cek port
            $port8947 = netstat -an | Select-String ":8947"
            if ($port8947) {
                Write-Host "✅ Port 8947 is active" -ForegroundColor Green
            } else {
                Write-Host "⚠️ Port 8947 not detected" -ForegroundColor Yellow
            }
            
        } else {
            Write-Host "❌ Service not installed" -ForegroundColor Red
        }
        
    } catch {
        Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Main execution
switch ($Action.ToLower()) {
    "install" { 
        Install-Service 
    }
    "uninstall" { 
        Uninstall-Service 
    }
    "status" { 
        Get-ServiceStatus 
    }
    default {
        Write-Host "Usage:" -ForegroundColor Cyan
        Write-Host "  .\service-manager.ps1 install   - Install service" -ForegroundColor White
        Write-Host "  .\service-manager.ps1 uninstall - Uninstall service" -ForegroundColor White  
        Write-Host "  .\service-manager.ps1 status    - Check service status" -ForegroundColor White
    }
}