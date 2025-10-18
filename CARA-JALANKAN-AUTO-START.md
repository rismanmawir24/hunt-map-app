# ============================================================================
# CARA MENJALANKAN AUTO-START CONFIGURATION
# ============================================================================

## METODE 1: Double-click file BAT (PALING MUDAH)

1. Buka Windows Explorer
2. Navigasi ke: C:\Projects\hunt-map-app
3. Double-click file: run-auto-start-as-admin.bat
4. Klik "Yes" pada UAC prompt
5. Script akan otomatis berjalan

## METODE 2: Run as Administrator dari PowerShell

1. Klik tombol Start Windows
2. Ketik: PowerShell
3. Klik kanan "Windows PowerShell"
4. Pilih "Run as administrator"
5. Klik "Yes" pada UAC prompt
6. Jalankan perintah berikut:

```powershell
cd C:\Projects\hunt-map-app
.\ensure-auto-start-all.ps1
```

## METODE 3: Run as Administrator dari File Explorer

1. Buka Windows Explorer
2. Navigasi ke: C:\Projects\hunt-map-app
3. Klik kanan file: ensure-auto-start-all.ps1
4. Pilih "Run with PowerShell"
5. Atau: Shift + Klik kanan → "Run as administrator"

## METODE 4: Menggunakan Command Prompt sebagai Admin

1. Klik tombol Start Windows
2. Ketik: cmd
3. Klik kanan "Command Prompt"
4. Pilih "Run as administrator"
5. Klik "Yes" pada UAC prompt
6. Jalankan perintah:

```cmd
cd C:\Projects\hunt-map-app
powershell -ExecutionPolicy Bypass -File ensure-auto-start-all.ps1
```

## KENAPA PERLU ADMINISTRATOR?

Script perlu Administrator privileges untuk:
- Mengubah Windows Service StartType ke Automatic
- Start/Stop Windows Services
- Membaca Event Logs
- Membuat/modify system files

## TROUBLESHOOTING

### "Execution Policy" Error
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

### "Access Denied" Error
Pastikan Anda benar-benar running as Administrator:
- Lihat title bar PowerShell, harus ada tulisan "Administrator"

### UAC Prompt Tidak Muncul
1. Cek UAC settings di Control Panel
2. User Account Control → Change settings
3. Geser ke level "Default" atau lebih tinggi

## QUICK CHECK: Apakah Sudah Administrator?

Jalankan di PowerShell:
```powershell
([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
```

Jika hasil: **True** → Anda sudah Administrator ✓
Jika hasil: **False** → Perlu run as Administrator ✗

============================================================================
SETELAH SCRIPT SELESAI, WEBSITE AKAN OTOMATIS ONLINE SAAT PC MENYALA! 🚀
============================================================================
