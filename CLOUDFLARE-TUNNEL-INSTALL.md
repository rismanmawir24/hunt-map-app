# 🚀 CLOUDFLARE TUNNEL INSTALLATION GUIDE

**Tunnel Name**: Hunt-maps  
**Tunnel ID**: 656f9ed3-133e-46b3-8ac9-476110db20f4  
**Public URL**: https://qr-drive.uk  
**Backend**: http://localhost:8947

---

## 📋 QUICK INSTALL (Administrator Required)

### Method 1: Using Admin PowerShell (Recommended)

1. **Open PowerShell as Administrator**
   - Press `Windows + X`
   - Click "Windows PowerShell (Admin)" or "Terminal (Admin)"

2. **Navigate to project folder**
   ```powershell
   cd C:\Projects\hunt-map-app
   ```

3. **Install Cloudflare Tunnel service**
   ```powershell
   cloudflared service install eyJhIjoiM2E3MjAyYzkxMTJkYzM2YTA0YWMzN2IyNDg4ZWY4Y2EiLCJ0IjoiNjU2ZjllZDMtMTMzZS00NmIzLThhYzktNDc2MTEwZGIyMGY0IiwicyI6Ik5EVTVNekZrTjJJdFpqSTBZeTAwWWpZMUxXSXlPREl0Wm1aa1pHVXdPV05sTkRCbSJ9
   ```

4. **Verify installation**
   ```powershell
   Get-Service *cloudflare*
   ```

Expected output:
```
Status   Name               DisplayName
------   ----               -----------
Running  Cloudflared-...    Cloudflare Tunnel
```

---

### Method 2: Using Installation Script

1. **Open PowerShell as Administrator**

2. **Run installation script**
   ```powershell
   cd C:\Projects\hunt-map-app
   .\install-cloudflare-service.ps1
   ```

The script will:
- ✅ Check cloudflared installation
- ✅ Stop existing services
- ✅ Install new service with token
- ✅ Configure automatic startup
- ✅ Start the service
- ✅ Verify status

---

## 🔍 VERIFY INSTALLATION

### Check Service Status
```powershell
# Check if service is running
Get-Service *cloudflare*

# Or use check script
.\check-services.ps1
```

### Test Connectivity
```powershell
# Run test script
.\test-tunnel.ps1

# Or manual test
curl http://localhost:8947/ping
curl https://qr-drive.uk/ping
```

---

## ⚙️ SERVICE MANAGEMENT

### Start Service
```powershell
Start-Service -Name "Cloudflared-*"
```

### Stop Service
```powershell
Stop-Service -Name "Cloudflared-*"
```

### Restart Service
```powershell
Restart-Service -Name "Cloudflared-*"
```

### Check Service Status
```powershell
Get-Service *cloudflare* | Format-List *
```

---

## 🐛 TROUBLESHOOTING

### Issue: "Access is denied" error
**Solution**: You must run PowerShell as Administrator

### Issue: cloudflared not found
**Solution**: Install cloudflared first
```powershell
winget install --id Cloudflare.cloudflared
```

### Issue: Service won't start
**Solution**: Check logs
```powershell
# View service logs
Get-EventLog -LogName Application -Source Cloudflare* -Newest 20

# Or check cloudflared logs
cloudflared tunnel info 656f9ed3-133e-46b3-8ac9-476110db20f4
```

### Issue: Port 8947 not accessible
**Solution**: Make sure Hunt Map Generator service is running
```powershell
Get-Service huntmapgenerator.exe
Start-Service huntmapgenerator.exe
```

---

## 📊 COMPLETE SYSTEM STATUS

After successful installation, you should have:

### Windows Services Running:
```
✅ Hunt Map Generator (port 8947)
✅ Hunt Map Control Panel (port 9527)
✅ Cloudflare Tunnel (Hunt-maps)
```

### Access URLs:
```
✅ Local App:     http://localhost:8947
✅ Control Panel: http://localhost:9527
✅ Public Domain: https://qr-drive.uk
```

---

## 🔄 AUTO-START CONFIGURATION

After installation, all services will start automatically on Windows boot:

1. **Hunt Map Generator** → Auto-start ✅
2. **Hunt Map Control Panel** → Auto-start ✅
3. **Cloudflare Tunnel** → Auto-start ✅

No manual intervention required after restart!

---

## 🧪 TEST COMMANDS

```powershell
# 1. Check all services
Get-Service huntmapgenerator.exe, huntmapcontrolpanel.exe, *cloudflare*

# 2. Test local endpoint
Invoke-WebRequest http://localhost:8947/ping

# 3. Test public endpoint
Invoke-WebRequest https://qr-drive.uk/ping

# 4. Run complete diagnostics
.\check-services.ps1
.\test-tunnel.ps1
```

---

## 📝 UNINSTALL (If Needed)

To remove Cloudflare Tunnel service:

```powershell
# Run as Administrator
cloudflared service uninstall

# Or manually
$svc = Get-Service *cloudflare* | Select-Object -First 1
Stop-Service $svc.Name
sc.exe delete $svc.Name
```

---

## 💡 NOTES

- **Token Security**: Token is already embedded in service configuration
- **Automatic Restart**: Service will auto-restart on failure
- **Tunnel Status**: Monitor at https://dash.cloudflare.com
- **Local Access**: Always works even if tunnel is down
- **Public Access**: Depends on Cloudflare Tunnel service status

---

## 🎯 QUICK REFERENCE

| Action | Command |
|--------|---------|
| Install Service | `cloudflared service install <token>` |
| Check Status | `Get-Service *cloudflare*` |
| Start Service | `Start-Service Cloudflared-*` |
| Stop Service | `Stop-Service Cloudflared-*` |
| Test Local | `curl http://localhost:8947/ping` |
| Test Public | `curl https://qr-drive.uk/ping` |
| View Logs | `Get-EventLog -LogName Application -Source Cloudflare*` |

---

**Installation created by**: GitHub Copilot  
**Date**: October 14, 2025  
**Status**: Ready to install
