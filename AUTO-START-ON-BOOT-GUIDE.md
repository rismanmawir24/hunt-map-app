# Panduan Auto-Start Website saat PC Menyala

**Tanggal:** 16 Oktober 2025  
**Tujuan:** Memastikan website Hunt Map (https://qr-drive.uk) otomatis online saat PC menyala

---

## 🎯 Yang Harus Terjadi Saat PC Menyala

Saat PC menyala, **3 service** harus otomatis running:

1. ✅ **huntmapgenerator.exe** - Server Node.js (Port 8947)
2. ✅ **CloudflaredTunnel** - Tunnel ke qr-drive.uk
3. ⚠️ **huntmapcontrolpanel.exe** - Control Panel (opsional)

Jika ketiga service running → **Website langsung online!**

---

## ⚡ Solusi Cepat - Jalankan Script Auto-Start

### Langkah 1: Jalankan Konfigurasi Auto-Start

```powershell
# Buka PowerShell sebagai Administrator
# (Klik kanan PowerShell -> Run as Administrator)

# Masuk ke folder project
cd C:\Projects\hunt-map-app

# Jalankan script konfigurasi
.\ensure-auto-start-all.ps1
```

**Script akan otomatis:**
- ✓ Set semua service ke **Automatic** startup
- ✓ Start semua service yang stopped
- ✓ Test koneksi server lokal (localhost:8947)
- ✓ Test koneksi Cloudflare (qr-drive.uk)
- ✓ Buat script monitoring untuk auto-restart
- ✓ Verifikasi semua berjalan dengan benar

### Langkah 2: Test dengan Restart PC

```powershell
# Restart PC untuk test
Restart-Computer
```

Setelah PC restart dan login Windows:
1. Tunggu **30 detik**
2. Buka browser
3. Akses: **https://qr-drive.uk**
4. Website seharusnya **langsung online!** 🚀

---

## 🔍 Status Saat Ini (Sebelum Perbaikan)

Hasil pemeriksaan service:

| Service Name | Status | StartType | Masalah |
|--------------|--------|-----------|---------|
| huntmapgenerator.exe | ✅ Running | Automatic | OK |
| CloudflaredTunnel | ❌ **Stopped** | Automatic | **Perlu di-start** |
| huntmapcontrolpanel.exe | ❌ **Stopped** | Automatic | Perlu di-start |

**Masalah Utama:**
- CloudflaredTunnel **Stopped** → Website tidak bisa diakses via qr-drive.uk
- Padahal StartType sudah **Automatic**, tapi service tidak running

**Penyebab:**
- Service crash atau error saat start
- Credentials file mungkin hilang
- Konfigurasi tunnel ada masalah
- Service dependencies tidak terpenuhi

---

## 📋 Checklist untuk Website Online Otomatis

Gunakan checklist ini untuk memastikan auto-start berfungsi:

### Saat PC Menyala (Boot Time)

- [ ] **Windows selesai boot** (masuk ke login screen)
- [ ] **Login ke Windows** (masuk ke desktop)
- [ ] **Tunggu 30 detik** (biarkan services start)

### Service Status Check

```powershell
# Periksa semua service
Get-Service | Where-Object {$_.Name -like '*huntmap*' -or $_.Name -like '*cloudflare*'}
```

**Expected result:**
```
Name                     Status  StartType
----                     ------  ---------
CloudflaredTunnel        Running Automatic ✓
huntmapcontrolpanel.exe  Running Automatic ✓
huntmapgenerator.exe     Running Automatic ✓
```

### Endpoint Testing

```powershell
# Test server lokal
curl http://localhost:8947

# Test tunnel (tunggu 10-15 detik dulu)
curl https://qr-drive.uk
```

**Expected result:**
- ✓ localhost:8947 → Returns HTML (Server running)
- ✓ https://qr-drive.uk → Returns HTML (Tunnel connected)

---

## 🔧 Troubleshooting

### Problem 1: CloudflaredTunnel Tidak Start Otomatis

**Gejala:**
- Service status: Stopped
- Website tidak bisa diakses via qr-drive.uk
- Error 1033 atau "tunnel not connected"

**Solusi:**

```powershell
# Jalankan fix script khusus tunnel
.\fix-cloudflare-tunnel.ps1
```

Atau manual:

```powershell
# Stop service dulu (jika ada)
Stop-Service CloudflaredTunnel -Force

# Set ke Automatic
Set-Service -Name CloudflaredTunnel -StartupType Automatic

# Start service
Start-Service CloudflaredTunnel

# Tunggu 10 detik
Start-Sleep -Seconds 10

# Test
curl https://qr-drive.uk
```

### Problem 2: huntmapgenerator.exe Tidak Running

**Gejala:**
- localhost:8947 tidak merespon
- Service status: Stopped
- Node.js process tidak ada

**Solusi:**

```powershell
# Start service
Start-Service huntmapgenerator.exe

# Tunggu 5 detik
Start-Sleep -Seconds 5

# Test
curl http://localhost:8947
```

Jika masih gagal:

```powershell
# Cek logs
Get-EventLog -LogName Application -Source huntmapgenerator.exe -Newest 10

# Atau jalankan manual untuk lihat error
cd C:\Projects\hunt-map-app
node server.js
```

### Problem 3: Service Start tapi Langsung Stop

**Gejala:**
- Service start sebentar lalu berhenti
- Status berubah dari Running → Stopped
- Event log menunjukkan error

**Penyebab & Solusi:**

1. **Port sudah dipakai**
   ```powershell
   # Cek apa yang pakai port 8947
   netstat -ano | findstr :8947
   
   # Kill process yang pakai port
   Stop-Process -Id [PID] -Force
   
   # Restart service
   Start-Service huntmapgenerator.exe
   ```

2. **File konfigurasi hilang**
   ```powershell
   # Cek file config
   Test-Path "C:\Projects\hunt-map-app\cloudflared-config.yml"
   Test-Path "C:\Users\advan\.cloudflared\656f9ed3-133e-46b3-8ac9-476110db20f4.json"
   ```

3. **Dependencies tidak terpenuhi**
   ```powershell
   # Cek apakah Node.js installed
   node --version
   
   # Cek apakah cloudflared installed
   cloudflared --version
   ```

### Problem 4: Website Online di Localhost tapi Tidak via Cloudflare

**Gejala:**
- ✓ http://localhost:8947 → OK
- ✗ https://qr-drive.uk → Error 1033 atau tidak bisa diakses

**Solusi:**

```powershell
# 1. Cek status tunnel
Get-Service CloudflaredTunnel

# 2. Restart tunnel
Restart-Service CloudflaredTunnel

# 3. Tunggu 15 detik
Start-Sleep -Seconds 15

# 4. Test lagi
curl https://qr-drive.uk
```

Jika masih gagal, cek di Cloudflare Dashboard:
- Login: https://dash.cloudflare.com/
- Navigasi: Zero Trust → Networks → Tunnels
- Cari tunnel: `656f9ed3-133e-46b3-8ac9-476110db20f4`
- Lihat status: Harus "Healthy" dengan ikon hijau

---

## 🛡️ Monitoring & Maintenance

### Auto-Restart Script

Script `monitor-services.ps1` telah dibuat untuk monitoring:

```powershell
# Jalankan monitor di background
Start-Process powershell -ArgumentList "-File monitor-services.ps1" -WindowStyle Hidden
```

**Fungsi monitor:**
- Cek service status setiap 60 detik
- Auto-restart jika service stopped
- Log semua aktivitas

### Manual Monitoring

```powershell
# Script sederhana untuk cek status
while ($true) {
    Clear-Host
    Write-Host "=== Hunt Map Status ===" -ForegroundColor Cyan
    Write-Host ""
    
    # Service status
    Get-Service | Where-Object {$_.Name -like '*huntmap*' -or $_.Name -like '*cloudflare*'} | Format-Table Name, Status, StartType
    
    # Test endpoints
    Write-Host "Testing localhost:8947..." -NoNewline
    try {
        $r = Invoke-WebRequest -Uri "http://localhost:8947" -TimeoutSec 3 -UseBasicParsing
        Write-Host " OK ($($r.StatusCode))" -ForegroundColor Green
    } catch {
        Write-Host " FAIL" -ForegroundColor Red
    }
    
    Write-Host "Testing qr-drive.uk..." -NoNewline
    try {
        $r = Invoke-WebRequest -Uri "https://qr-drive.uk" -TimeoutSec 5 -UseBasicParsing
        Write-Host " OK ($($r.StatusCode))" -ForegroundColor Green
    } catch {
        Write-Host " FAIL" -ForegroundColor Red
    }
    
    Write-Host ""
    Write-Host "Next check in 30 seconds... (Ctrl+C to stop)"
    Start-Sleep -Seconds 30
}
```

### Health Check Commands

```powershell
# Quick health check
Get-Service huntmapgenerator.exe, CloudflaredTunnel | Select-Object Name, Status, StartType

# Detailed status
.\check-services.ps1

# Test connectivity
curl http://localhost:8947
curl https://qr-drive.uk

# Check logs
Get-EventLog -LogName Application -Source huntmapgenerator.exe -Newest 5
Get-EventLog -LogName Application -Source CloudflaredTunnel -Newest 5
```

---

## 📊 Diagram Auto-Start Flow

```
PC Boot
   ↓
Windows Startup
   ↓
Windows Service Manager
   ↓
   ├─→ huntmapgenerator.exe (Automatic)
   │      ↓
   │   Start Node.js Server
   │      ↓
   │   Listen on port 8947
   │      ↓
   │   Server ONLINE ✓
   │
   ├─→ CloudflaredTunnel (Automatic)
   │      ↓
   │   Read cloudflared-config.yml
   │      ↓
   │   Connect to Cloudflare
   │      ↓
   │   Create tunnel to localhost:8947
   │      ↓
   │   Tunnel CONNECTED ✓
   │
   └─→ huntmapcontrolpanel.exe (Automatic)
          ↓
       Control Panel RUNNING ✓

RESULT: Website ONLINE di https://qr-drive.uk 🚀
```

---

## 🔒 Backup & Recovery

### Backup Service Configuration

```powershell
# Backup service info
sc query huntmapgenerator.exe > backup_service_generator.txt
sc query CloudflaredTunnel > backup_service_tunnel.txt

# Backup config files
Copy-Item cloudflared-config.yml backup_cloudflared-config.yml
Copy-Item "C:\Users\advan\.cloudflared\*.json" .\backup\ -Force
```

### Recovery dari Backup

```powershell
# Restore config
Copy-Item backup_cloudflared-config.yml cloudflared-config.yml -Force

# Reinstall service jika perlu
.\setup-auto-start.ps1
```

---

## ✅ Verification Checklist

Setelah menjalankan script, verifikasi dengan checklist ini:

### Immediate Checks (Sekarang)

- [ ] **Service huntmapgenerator.exe**: Running, Automatic
- [ ] **Service CloudflaredTunnel**: Running, Automatic
- [ ] **Service huntmapcontrolpanel.exe**: Running, Automatic (opsional)
- [ ] **http://localhost:8947**: Accessible (returns HTML)
- [ ] **https://qr-drive.uk**: Accessible (returns HTML)
- [ ] **No errors** dalam event logs

### After Restart Test

- [ ] **Restart PC** selesai
- [ ] **Tunggu 30 detik** setelah login
- [ ] **All services running** automatically
- [ ] **https://qr-drive.uk** accessible tanpa manual start
- [ ] **Website fully functional** (bisa create maps, share, etc)

---

## 📞 Support & Resources

### Scripts yang Tersedia

1. **`ensure-auto-start-all.ps1`** - Setup auto-start untuk semua service
2. **`fix-cloudflare-tunnel.ps1`** - Perbaikan khusus Cloudflare Tunnel
3. **`monitor-services.ps1`** - Monitoring dan auto-restart
4. **`check-services.ps1`** - Quick status check
5. **`setup-auto-start.ps1`** - Complete setup (legacy)

### Useful Commands

```powershell
# Start semua service
Start-Service huntmapgenerator.exe
Start-Service CloudflaredTunnel
Start-Service huntmapcontrolpanel.exe

# Restart semua service
Restart-Service huntmapgenerator.exe
Restart-Service CloudflaredTunnel

# Check status
Get-Service *huntmap*, CloudflaredTunnel

# View logs
Get-EventLog -LogName Application -Newest 20 | Where-Object {$_.Source -like '*hunt*' -or $_.Source -like '*cloudflare*'}
```

### Documentation Files

- **CLOUDFLARE-TUNNEL-ERROR-1033-FIX.md** - Troubleshooting Error 1033
- **AUTO-START-GUIDE.md** - Panduan lengkap auto-start
- **README-SERVICES.md** - Dokumentasi services

---

## 🎯 Expected Final State

Setelah semua konfigurasi selesai:

```
STATUS FINAL:
✓ huntmapgenerator.exe    Running, Automatic
✓ CloudflaredTunnel        Running, Automatic
✓ huntmapcontrolpanel.exe  Running, Automatic

ENDPOINTS:
✓ http://localhost:8947    → ONLINE
✓ https://qr-drive.uk      → ONLINE

AUTO-START:
✓ PC Menyala → Services Auto Start → Website ONLINE
✓ Tidak perlu manual start
✓ Monitoring script running
✓ Auto-restart jika crash

HASIL: Website Hunt Map otomatis online saat PC menyala! 🚀
```

---

**Next Step:** Jalankan `.\ensure-auto-start-all.ps1` sekarang!
