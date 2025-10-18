# Auto-Start Status & Quick Fix

## 📊 Current Status

### ✅ GOOD NEWS: Auto-Start is Already Set Up!

Your Hunt Map server is configured to start automatically:

```
Service Name: huntmapgenerator.exe
Status: Running ✅
Start Type: Automatic ✅
Port: 8947
```

**This means:** The server SHOULD start automatically when Windows boots.

---

## 🎯 Why It Might Not Seem "Auto"

The service auto-starts, but there are two scenarios:

### Scenario 1: Windows Boot
- Service starts when **Windows boots**
- Starts **before you login**
- Server runs in background
- You won't see any window

### Scenario 2: User Login
- If you want it to start **when you login**
- You need to add it to **Startup folder**
- More visible/controllable

---

## 🚀 Quick Fix: Add to Startup Folder

If you want the server to start when **YOU login** (not just Windows boot):

### Step 1: Run This Command
```powershell
.\add-to-startup.ps1
```

### Step 2: Logout & Login
Test if it works by logging out and back in.

### Step 3: Verify
After 15 seconds, open: http://localhost:8947

---

## 📋 Quick Commands

### Check if Server is Running
```powershell
# Method 1: Check process
Get-Process -Name node

# Method 2: Check service  
Get-Service huntmapgenerator.exe

# Method 3: Test in browser
curl http://localhost:8947
```

### Start Server Manually
```powershell
.\start-server.ps1
```

### Check Service Status
```powershell
.\check-services.ps1
```

---

## ✅ What You Have Now

1. ✅ **Windows Service** - Auto-starts on Windows boot (ALREADY WORKING)
2. ❌ **Startup Folder** - Auto-starts on user login (NOT YET SET UP)

---

## 💡 Recommendation

**For most users:** Add to Startup folder for easier control
```powershell
.\add-to-startup.ps1
```

**For servers:** Use existing Windows Service (already configured)

---

## 🎉 Summary

Your server IS configured for auto-start via Windows Service. It should start automatically when Windows boots. 

If you want it to also/instead start when you login, run:
```powershell
.\add-to-startup.ps1
```

Then logout and login to test!
