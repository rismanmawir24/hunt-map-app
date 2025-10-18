# Hunt Map Auto-Start Guide

## 📅 Date: October 16, 2025

## 🎯 Overview
Complete guide to set up Hunt Map server to start automatically when Windows boots or when you login.

---

## 🚀 Quick Start (Recommended)

### Method 1: Windows Startup (Easiest)

This method adds Hunt Map to your Windows Startup folder so it runs automatically when you login.

**Steps:**

1. Open PowerShell in the project folder
2. Run the add-to-startup script:
   ```powershell
   .\add-to-startup.ps1
   ```
3. Logout and login again to test
4. Server will start automatically!

**How it works:**
- Creates a VBS script in your Startup folder
- Runs PowerShell script hidden in background
- No console window appears
- Server starts within 10-15 seconds after login

**Location:**
```
C:\Users\[YourUsername]\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\HuntMapStarter.vbs
```

**To Remove:**
Delete the VBS file from Startup folder or run:
```powershell
Remove-Item "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\HuntMapStarter.vbs"
```

---

### Method 2: Windows Service (Advanced)

This method uses Windows Services that you already have installed.

**Current Status:**
```
✅ huntmapgenerator.exe - Status: Running, StartType: Automatic
⚠️ huntmapcontrolpanel.exe - Status: Stopped, StartType: Automatic
```

**The service is already set to Automatic**, so it should start when Windows boots.

**To verify services:**
```powershell
Get-Service | Where-Object {$_.Name -like '*huntmap*'} | Select-Object Name, Status, StartType
```

**To manually start a service:**
```powershell
Start-Service huntmapgenerator.exe
```

**To check if service is running:**
```powershell
.\check-services.ps1
```

---

## 📋 Available Scripts

### 1. `start-server.ps1` - Manual Server Start
Starts the server manually when you want to run it.

**Usage:**
```powershell
.\start-server.ps1
```

**Features:**
- Checks if server is already running
- Starts server in hidden background process
- Tests if server is responding
- Shows access URLs

**Output:**
```
========================================
  HUNT MAP APP - AUTO START
========================================

✅ Node.js version: v20.x.x
✅ Project path: C:\Projects\hunt-map-app

Starting Hunt Map server...

✅ Server started successfully!
   Process ID: 12345

========================================
  SERVER IS RUNNING!
========================================

Access URLs:
• Main App:  http://localhost:8947
• Gallery:   http://localhost:8947/galery
• Admin:     http://localhost:8947/admin.html
```

---

### 2. `add-to-startup.ps1` - Add to Windows Startup
Adds Hunt Map to Windows Startup folder for automatic start on login.

**Usage:**
```powershell
.\add-to-startup.ps1
```

**What it does:**
1. Checks if start-server.ps1 exists
2. Gets your Windows Startup folder path
3. Creates HuntMapStarter.vbs in Startup folder
4. VBS script runs PowerShell hidden in background

**Output:**
```
========================================
  SUCCESSFULLY ADDED TO STARTUP!
========================================

What happens now:
• Hunt Map will start automatically when you login to Windows
• Server runs hidden in background
• No console window will appear
• Access app at http://localhost:8947
```

---

### 3. `check-services.ps1` - Check Service Status
Checks status of Hunt Map services and attempts to start them if stopped.

**Usage:**
```powershell
.\check-services.ps1
```

**Output:**
```
=== Hunt Map Services Status ===
✅ huntmapgenerator.exe: Running
❌ huntmapcontrolpanel.exe: Stopped
   Attempting to start...
```

---

### 4. `setup-auto-start.ps1` - Full Setup (Advanced)
Complete setup script for services and Cloudflare tunnel.

**Requires Administrator privileges!**

**Usage:**
```powershell
# Right-click PowerShell → Run as Administrator
.\setup-auto-start.ps1
```

**What it does:**
1. Checks existing services
2. Sets services to Automatic startup
3. Starts stopped services
4. Configures Cloudflare Tunnel
5. Creates verification scripts
6. Tests endpoints

---

## 🔍 Current Setup Status

### ✅ What's Already Working:

1. **Windows Service Installed**
   - Name: `huntmapgenerator.exe`
   - Status: Running
   - Start Type: Automatic ✅
   - **This means the server SHOULD start automatically on Windows boot**

2. **Service Manager Available**
   - `service-manager.ps1` for managing services
   - `check-services.ps1` for status checking

3. **Server Running**
   - Currently running on port 8947
   - Process ID: 2648 (started: 16/10/2025 11:05:34)

### ⚠️ What Might Need Attention:

1. **Control Panel Service**
   - Status: Stopped
   - May need to be started manually if needed

2. **Startup Method**
   - Windows Service is set to Automatic
   - But you can also add Startup folder method for redundancy

---

## 🧪 Testing Auto-Start

### Test Method 1: Restart Computer
```
1. Restart Windows
   ↓
2. Wait 30 seconds after login
   ↓
3. Check if server is running:
   Get-Process -Name node
   ↓
4. Test in browser:
   http://localhost:8947
```

### Test Method 2: Check Service
```powershell
# Check service status
Get-Service huntmapgenerator.exe

# If not running, start it
Start-Service huntmapgenerator.exe

# Verify
Get-Service huntmapgenerator.exe
```

### Test Method 3: Check Process
```powershell
# Find node processes
Get-Process -Name node | Select-Object Id, StartTime

# Check which port they're using
Get-NetTCPConnection -LocalPort 8947 -State Listen
```

---

## 🔧 Troubleshooting

### Server Not Starting Automatically

**Check 1: Service Status**
```powershell
Get-Service huntmapgenerator.exe | Select-Object Name, Status, StartType
```

**Check 2: Service Logs**
```powershell
Get-EventLog -LogName Application -Source huntmapgenerator.exe -Newest 10
```

**Check 3: Manual Start**
```powershell
.\start-server.ps1
```

**Check 4: Port Conflict**
```powershell
Get-NetTCPConnection -LocalPort 8947 -State Listen
```

### Service Won't Start

**Solution 1: Restart Service**
```powershell
Restart-Service huntmapgenerator.exe
```

**Solution 2: Reinstall Service**
```powershell
# Stop and remove old service
Stop-Service huntmapgenerator.exe
sc.exe delete huntmapgenerator.exe

# Reinstall (run from project folder)
npm run install-service
```

**Solution 3: Check Dependencies**
```powershell
# Verify Node.js
node --version

# Verify project files
Test-Path C:\Projects\hunt-map-app\server.js
```

### Startup Script Not Working

**Check 1: Startup Folder**
```powershell
# Open Startup folder
explorer "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup"

# Check if VBS file exists
Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\HuntMapStarter.vbs"
```

**Check 2: Re-run Add-to-Startup**
```powershell
.\add-to-startup.ps1
```

**Check 3: Test VBS Script Manually**
```powershell
# Navigate to Startup folder
cd "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup"

# Run VBS script
.\HuntMapStarter.vbs
```

---

## 💡 Recommendations

### For Daily Use:
**Use Windows Startup Method** (Method 1)
- Easy to set up
- Easy to remove
- Runs on user login
- No admin rights needed

**Command:**
```powershell
.\add-to-startup.ps1
```

### For Server/Production:
**Use Windows Service** (Method 2)
- Already configured ✅
- Runs on Windows boot
- Runs even before login
- More reliable for 24/7 operation

**Already working!** Service is set to Automatic.

### For Development:
**Manual Start**
```powershell
.\start-server.ps1
```
Or:
```powershell
node server.js
```

---

## 📊 Comparison

| Feature | Startup Folder | Windows Service | Manual |
|---------|---------------|-----------------|--------|
| Auto-start | ✅ On login | ✅ On boot | ❌ Manual |
| Admin needed | ❌ No | ✅ Yes | ❌ No |
| Hidden | ✅ Yes | ✅ Yes | ❌ Console visible |
| Easy setup | ✅✅ Very easy | ⚠️ Complex | ✅✅ Very easy |
| Easy remove | ✅✅ Delete file | ⚠️ Need admin | ✅✅ Close window |
| For users | ✅✅ Perfect | ⚠️ Overkill | ✅ Good |
| For servers | ⚠️ Limited | ✅✅ Perfect | ❌ Not suitable |
| Current status | ❌ Not set up | ✅ Already working | ✅ Can use anytime |

---

## 🎯 Recommended Actions

### If You Want Auto-Start on Login:
```powershell
# Run this once:
.\add-to-startup.ps1

# Then logout and login to test
```

### If You Want to Use Existing Service:
```powershell
# It's already set up! Just restart Windows to verify:
Restart-Computer

# Or check current status:
Get-Service huntmapgenerator.exe
```

### If You Want Manual Control:
```powershell
# Start when needed:
.\start-server.ps1

# Or directly:
node server.js
```

---

## 📞 Quick Reference

### Check if Running
```powershell
# Method 1: Check process
Get-Process -Name node

# Method 2: Check port
Get-NetTCPConnection -LocalPort 8947 -State Listen

# Method 3: Check service
Get-Service huntmapgenerator.exe

# Method 4: Test HTTP
curl http://localhost:8947
```

### Start Server
```powershell
# Method 1: Use script
.\start-server.ps1

# Method 2: Use service
Start-Service huntmapgenerator.exe

# Method 3: Direct
node server.js
```

### Stop Server
```powershell
# Method 1: Kill all node processes
Get-Process -Name node | Stop-Process -Force

# Method 2: Stop service
Stop-Service huntmapgenerator.exe

# Method 3: Kill specific process
Stop-Process -Id [ProcessID]
```

---

## ✅ Summary

**Current State:**
- ✅ Windows Service installed and running
- ✅ Service set to Automatic startup
- ✅ Server currently running on port 8947
- ❌ Startup folder method not yet configured

**To Enable Auto-Start on Login:**
```powershell
.\add-to-startup.ps1
```

**To Verify Auto-Start Works:**
```
1. Restart computer
2. Wait 30 seconds
3. Open http://localhost:8947
4. Should see Hunt Map app! 🎉
```

The service is already configured to auto-start, but if you want additional redundancy or prefer starting on login instead of boot, use the Startup folder method!
