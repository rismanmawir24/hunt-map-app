# ============================================================================
# CARA MUDAH START SERVICE CLOUDFLARE TUNNEL
# (Jika auto-start script tidak bisa jalan)
# ============================================================================

## MASALAH SAAT INI:

Service CloudflaredTunnel: STOPPED ❌
Service huntmapgenerator.exe: RUNNING ✅

Akibat: Website tidak bisa diakses via https://qr-drive.uk

## SOLUSI CEPAT - TANPA SCRIPT:

### CARA 1: Gunakan services.msc (GUI - Paling Mudah!)

1. Tekan tombol Windows + R
2. Ketik: services.msc
3. Tekan Enter
4. Cari "CloudflaredTunnel" atau "Cloudflare Tunnel - Hunt-maps"
5. Klik kanan → Start
6. Tunggu 10 detik
7. Test: buka https://qr-drive.uk di browser

### CARA 2: Command Line (Copy-Paste)

Buka Command Prompt (CMD) BIASA (tidak perlu Administrator):

```cmd
sc start CloudflaredTunnel
```

Atau jika perlu Administrator, buka CMD as Admin:

1. Tekan Windows + X
2. Pilih "Windows Terminal (Admin)" atau "Command Prompt (Admin)"
3. Klik Yes pada UAC
4. Jalankan: sc start CloudflaredTunnel

### CARA 3: PowerShell Admin Manual

1. Tekan Windows + X
2. Pilih "Windows PowerShell (Admin)" atau "Terminal (Admin)"
3. Klik Yes pada UAC
4. Copy-paste perintah ini:

```powershell
Start-Service CloudflaredTunnel
Start-Sleep -Seconds 10
Get-Service CloudflaredTunnel
Invoke-WebRequest https://qr-drive.uk -UseBasicParsing
```

Jika sukses, akan muncul status code 200!

## VERIFIKASI BERHASIL:

Setelah start service, cek dengan:

```powershell
Get-Service CloudflaredTunnel
```

Hasilnya harus:
```
Name              Status  StartType
----              ------  ---------
CloudflaredTunnel Running Automatic
```

Lalu test website:
- Buka browser
- Akses: https://qr-drive.uk
- Website harus bisa diakses! ✅

## JIKA MASIH ERROR:

Jika service langsung stop lagi setelah start, kemungkinan:

1. Credentials file hilang
2. Konfigurasi tunnel ada masalah
3. Port 8947 tidak accessible

Solusi:
```powershell
# Cek apakah server Node.js running
Get-Process -Name node

# Jika tidak ada, start server dulu:
cd C:\Projects\hunt-map-app
node server.js
```

Biarkan server running, lalu start CloudflaredTunnel lagi.

## AUTO-START UNTUK NEXT BOOT:

Service sudah diset ke "Automatic", jadi seharusnya auto-start saat PC reboot.

Untuk test:
1. Restart PC
2. Tunggu 30 detik setelah login
3. Cek: Get-Service CloudflaredTunnel
4. Seharusnya status: Running

Jika masih stopped setelah reboot, ada masalah dengan service configuration.

============================================================================
RINGKASAN: Gunakan CARA 1 (services.msc) - Paling Mudah!
============================================================================
