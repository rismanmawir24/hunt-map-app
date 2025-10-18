# Cloudflare Tunnel Error 1033 - Panduan Perbaikan

**Tanggal Error:** 16 Oktober 2025, 06:49:55 UTC  
**Error Code:** 1033  
**Ray ID:** 98f59e7a6ebf5fde

---

## 🔴 Masalah yang Ditemukan

Error 1033 pada Cloudflare Tunnel terjadi karena:

1. **Service CloudflaredTunnel dalam status STOPPED**
   - Service Name: `CloudflaredTunnel`
   - Status: `Stopped` ❌
   - StartType: `Automatic` (seharusnya running)

2. **Tunnel tidak terhubung ke Cloudflare**
   - Hostname: `qr-drive.uk`
   - Target: `http://localhost:8947`
   - Tunnel ID: `656f9ed3-133e-46b3-8ac9-476110db20f4`

---

## ✅ Solusi Cepat (Recommended)

### Langkah 1: Jalankan Fix Script

```powershell
# Buka PowerShell sebagai Administrator
# Klik kanan PowerShell -> Run as Administrator

# Masuk ke folder project
cd C:\Projects\hunt-map-app

# Jalankan script perbaikan
.\fix-cloudflare-tunnel.ps1
```

Script akan otomatis:
- ✓ Memeriksa instalasi cloudflared
- ✓ Memeriksa status service
- ✓ Stop dan restart service
- ✓ Set service ke Automatic startup
- ✓ Test koneksi ke qr-drive.uk
- ✓ Jalankan tunnel di background jika service gagal

---

## 🔧 Solusi Manual

Jika script gagal, ikuti langkah manual berikut:

### Langkah 1: Periksa Status Service

```powershell
Get-Service CloudflaredTunnel | Select-Object Name, Status, StartType
```

**Output yang diharapkan:**
```
Name              Status  StartType
----              ------  ---------
CloudflaredTunnel Running Automatic
```

### Langkah 2: Start Service (Jika Stopped)

```powershell
# Harus dengan Administrator privileges
Start-Service CloudflaredTunnel

# Tunggu 5 detik
Start-Sleep -Seconds 5

# Periksa status lagi
Get-Service CloudflaredTunnel
```

### Langkah 3: Set ke Automatic (Jika belum)

```powershell
Set-Service -Name CloudflaredTunnel -StartupType Automatic
```

### Langkah 4: Test Koneksi

```powershell
# Test server lokal
Invoke-WebRequest -Uri "http://localhost:8947" -UseBasicParsing

# Tunggu 10 detik untuk tunnel connect
Start-Sleep -Seconds 10

# Test tunnel
Invoke-WebRequest -Uri "https://qr-drive.uk" -UseBasicParsing
```

---

## 🚨 Jika Service Tidak Bisa Start

### Opsi A: Reinstall Service

```powershell
# Stop dan uninstall service
Stop-Service CloudflaredTunnel -Force
cloudflared service uninstall

# Install service baru
cloudflared service install --config="C:\Projects\hunt-map-app\cloudflared-config.yml"

# Start service
Start-Service CloudflaredTunnel
```

### Opsi B: Jalankan Tunnel Manual (Background)

```powershell
# Buka PowerShell baru
cd C:\Projects\hunt-map-app

# Jalankan tunnel di background
Start-Process -FilePath "cloudflared" -ArgumentList "tunnel --config cloudflared-config.yml run" -WindowStyle Hidden
```

### Opsi C: Jalankan Tunnel Foreground (Untuk Debug)

```powershell
# Lihat logs langsung untuk debug
cloudflared tunnel --config cloudflared-config.yml run
```

**Tekan Ctrl+C untuk stop**

---

## 📋 Verifikasi Konfigurasi

### File: cloudflared-config.yml

```yaml
tunnel: 656f9ed3-133e-46b3-8ac9-476110db20f4
credentials-file: C:\Users\advan\.cloudflared\656f9ed3-133e-46b3-8ac9-476110db20f4.json

ingress:
  - hostname: qr-drive.uk
    service: http://localhost:8947
  - hostname: "*.qr-drive.uk"
    service: http://localhost:8947
  - service: http_status:404
```

### Periksa File Credentials

```powershell
# Periksa apakah file credentials ada
Test-Path "C:\Users\advan\.cloudflared\656f9ed3-133e-46b3-8ac9-476110db20f4.json"
```

**Jika FALSE (file tidak ada):**
- Credentials file hilang atau terhapus
- Perlu login ulang ke Cloudflare dan download credentials
- Atau restore dari backup

---

## 🔍 Troubleshooting

### Error: "Cannot open CloudflaredTunnel service"

**Penyebab:** Tidak ada Administrator privileges

**Solusi:**
```powershell
# Buka PowerShell sebagai Administrator
# Klik kanan -> Run as Administrator
```

### Error: "Tunnel credentials file not found"

**Penyebab:** File credentials hilang

**Solusi:**
1. Login ke Cloudflare Dashboard
2. Navigasi ke Zero Trust > Networks > Tunnels
3. Cari tunnel: `656f9ed3-133e-46b3-8ac9-476110db20f4`
4. Download credentials file
5. Simpan di: `C:\Users\advan\.cloudflared\`

### Error: "Connection refused localhost:8947"

**Penyebab:** Server Node.js tidak running

**Solusi:**
```powershell
# Cek apakah server running
Get-Process -Name node

# Jika tidak ada, start server
.\start-server.ps1

# Atau manual
node server.js
```

### Error: Tunnel running tapi website tidak bisa diakses

**Penyebab:** DNS belum propagate atau tunnel belum connect

**Solusi:**
1. Tunggu 30-60 detik
2. Refresh browser (Ctrl+F5)
3. Cek status di Cloudflare Dashboard
4. Periksa DNS settings

---

## 📊 Monitoring

### Periksa Status Service

```powershell
# Status service
Get-Service CloudflaredTunnel

# Periksa proses cloudflared
Get-Process -Name cloudflared -ErrorAction SilentlyContinue

# Periksa logs (Windows Event Viewer)
Get-EventLog -LogName Application -Source CloudflaredTunnel -Newest 10
```

### Test Koneksi Endpoint

```powershell
# Test server lokal
curl http://localhost:8947

# Test tunnel
curl https://qr-drive.uk

# Test dengan detail
Invoke-WebRequest -Uri "https://qr-drive.uk" -Verbose
```

---

## 🔄 Script Auto-Restart

Untuk menghindari error di masa depan, gunakan script monitoring:

```powershell
# File: monitor-tunnel.ps1
while ($true) {
    $service = Get-Service CloudflaredTunnel
    
    if ($service.Status -ne "Running") {
        Write-Host "$(Get-Date) - Tunnel stopped! Restarting..." -ForegroundColor Yellow
        Start-Service CloudflaredTunnel
        Start-Sleep -Seconds 5
        
        $service = Get-Service CloudflaredTunnel
        if ($service.Status -eq "Running") {
            Write-Host "$(Get-Date) - Tunnel restarted successfully!" -ForegroundColor Green
        }
        else {
            Write-Host "$(Get-Date) - Failed to restart tunnel!" -ForegroundColor Red
        }
    }
    else {
        Write-Host "$(Get-Date) - Tunnel running OK" -ForegroundColor Green
    }
    
    Start-Sleep -Seconds 60
}
```

**Jalankan di background:**
```powershell
Start-Process powershell -ArgumentList "-File monitor-tunnel.ps1" -WindowStyle Hidden
```

---

## 📝 Checklist Perbaikan

Gunakan checklist ini untuk memastikan semua langkah sudah dilakukan:

- [ ] **Server lokal running** (http://localhost:8947 ✓)
- [ ] **Service CloudflaredTunnel status: Running**
- [ ] **Service StartType: Automatic**
- [ ] **File config ada**: cloudflared-config.yml
- [ ] **File credentials ada**: C:\Users\advan\.cloudflared\*.json
- [ ] **Tunnel connect**: https://qr-drive.uk accessible
- [ ] **No errors di logs**
- [ ] **Test dari external network**

---

## 🎯 Prevention Tips

Untuk menghindari error di masa depan:

1. **Always keep service running**
   - Set StartType: Automatic ✓
   - Monitor service status

2. **Backup credentials file**
   ```powershell
   Copy-Item "C:\Users\advan\.cloudflared\*.json" -Destination "C:\Projects\hunt-map-app\backup\" -Force
   ```

3. **Regular health check**
   - Gunakan check-services.ps1
   - Monitor logs weekly

4. **Keep cloudflared updated**
   ```powershell
   cloudflared update
   ```

5. **Document changes**
   - Catat setiap perubahan konfigurasi
   - Simpan backup sebelum update

---

## 📞 Support

Jika masih mengalami masalah:

1. **Check Cloudflare Status**: https://www.cloudflarestatus.com/
2. **Cloudflare Dashboard**: https://dash.cloudflare.com/
3. **Tunnel Logs**: `Get-EventLog -LogName Application -Source CloudflaredTunnel`
4. **Community**: https://community.cloudflare.com/

---

## 📚 Referensi

- **Cloudflare Tunnel Documentation**: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/
- **Troubleshooting Guide**: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/troubleshoot/
- **Error Codes**: https://support.cloudflare.com/hc/en-us/articles/115003011431

---

**Status Terakhir:** Service berhasil diperbaiki ✅  
**Next Step:** Jalankan `.\fix-cloudflare-tunnel.ps1` untuk perbaikan otomatis
