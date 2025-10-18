# Hunt Map App

Aplikasi web untuk membuat peta hunt interaktif dari screenshot Google Maps dengan fitur panah dan catatan yang dapat disesuaikan.

## 🚀 Fitur Utama

- **Screenshot Google Maps**: Ambil screenshot otomatis dari link Google Maps menggunakan Puppeteer
- **Interactive Arrow Placement**: Klik di mana saja pada gambar untuk menempatkan panah
- **Drag & Rotate**: Seret panah untuk memindah, ALT+drag untuk memutar
- **Text Overlay**: Tambahkan kotak teks transparan dengan catatan
- **JPG Export**: Export hasil ke file JPG berkualitas tinggi
- **Backup System**: Simpan otomatis ke storage/database dengan cleanup 7 hari
- **Gallery**: Halaman galeri untuk melihat backup (akses manual via `/galery`)

## 📁 Struktur Proyek

```
hunt-map-app/
├─ package.json
├─ server.js                # Backend Express + Puppeteer
├─ README.md
├─ storage/
│  └─ database/             # Backup JPG files + meta.json
├─ public/
│  ├─ index.html            # Halaman utama
│  ├─ galery.html           # Halaman galeri (manual access)
│  ├─ css/
│  │  └─ styles.css         # Styling lengkap
│  ├─ js/
│  │  └─ app.js             # Frontend logic
│  └─ fonts/
│     └─ (OCR fonts opsional)
```

## 🛠️ Instalasi & Setup

### 1. Install Dependencies
```bash
npm install
# If Puppeteer complains about missing browser:
npm run puppeteer:install
```

### 2. Jalankan Server
```bash
npm start
# atau
node server.js
```

### 3. Akses Aplikasi
- **Halaman Utama**: http://localhost:8947/
- **Gallery**: http://localhost:8947/galery (manual access)
- **Health Check**: http://localhost:8947/ping

### Troubleshooting Puppeteer (500 error)
- Error: "Could not find expected browser" → Install Chrome/Edge on the machine, or run `npm run puppeteer:install` to download Chromium.
- Alternatively set an env var to your browser path before start:
  - Windows example: `set PUPPETEER_EXECUTABLE_PATH=C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe`
  - PowerShell: `$env:PUPPETEER_EXECUTABLE_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'`

## 📖 Cara Penggunaan

### Membuat Hunt Map
1. Masukkan link Google Maps yang valid
2. Klik **CREATE** untuk membuat screenshot
3. **Klik di mana saja** pada gambar untuk menempatkan panah
4. **ALT + drag** untuk memutar panah, atau drag biasa untuk memindah
5. Edit teks catatan langsung pada kotak yang muncul
6. Klik **DOWNLOAD JPG** untuk menyimpan dan mengunduh hasil

### Fitur Lanjutan
- **Single Arrow Mode**: Panah baru menggantikan yang lama
- **Responsive Design**: Bekerja di desktop dan mobile
- **Touch Support**: Full support untuk perangkat sentuh
- **Auto Backup**: Semua hasil tersimpan otomatis di server

## 🔧 API Endpoints

### POST `/api/screenshot`
Screenshot Google Maps URL
```json
{
  "url": "https://www.google.com/maps/..."
}
```

### POST `/api/save-composition`
Simpan gambar final dengan panah dan teks
```json
{
  "imageBase64": "data:image/jpeg;base64,...",
  "sourceUrl": "https://www.google.com/maps/...",
  "locationLabel": "Catatan lokasi"
}
```

### GET `/api/backups?q=search`
Ambil daftar backup dengan filter opsional

## 🗂️ Storage & File Retention

### File Storage System

Aplikasi ini menggunakan **dual storage system**:

#### 1. **Temporary Files** (`proses/` folder)
- Menyimpan file sementara selama proses pembuatan hunt map
- **Auto-cleanup**: Setiap 30 menit
- **Retention**: 60 menit (1 jam)
- File types: `_raw.jpg`, `_preview.jpg`, `_with_note.jpg`, `_meta.json`

#### 2. **Permanent Storage** (`storage/database/` folder)
- Menyimpan file yang sudah didownload dan finalized
- **Auto-cleanup**: Setiap 24 jam
- **Retention**: 7 hari (1 minggu)
- **File types**:
  - Finalized hunt maps: `{id}.jpg`
  - Downloaded files: `downloaded_{timestamp}_{filename}.jpg`
  - Metadata: `meta.json`, `{id}_meta.json`

### Storage Endpoints

```bash
# Check storage status
GET /status

# Manual cleanup temporary files (older than X minutes)
POST /cleanup
Body: { "minutes": 60 }

# Manual cleanup storage files (older than X days)
POST /cleanup/storage
Body: { "days": 7 }

# View archive files
GET /api/archive

# View recent activity
GET /api/activity/recent?days=7
```

### Important Notes

- ⚠️ **File yang sudah didownload akan disimpan di storage selama 7 hari**
- 🗑️ **Files older than 7 days will be permanently deleted**
- 💾 **Backup files manually if you need them for longer than 7 days**
- 📊 **Monitor storage usage via `/status` endpoint**

For detailed information, see [STORAGE-RETENTION-GUIDE.md](./STORAGE-RETENTION-GUIDE.md)

## ⚙️ Konfigurasi

### Environment Variables
```bash
PORT=8947  # Default port
```

### Puppeteer Settings
- Viewport: 1280x800
- Quality: 85% JPEG
- Wait time: 1.4s untuk loading

### File Limits
- Image upload: 10MB max
- Text notes: 500 karakter max

## 🔒 Security Notes

- **Rate limiting**: Pertimbangkan tambahkan untuk endpoint screenshot
- **Input validation**: URL harus mengandung 'google.com' atau 'maps'
- **File cleanup**: Auto-delete setelah 7 hari
- **CORS**: Enabled untuk development

## 📱 Browser Compatibility

- **Modern browsers**: Chrome, Firefox, Safari, Edge
- **Mobile**: iOS Safari, Chrome Mobile
- **Features**: Pointer Events, Canvas, File API

## 🚨 Troubleshooting

### Puppeteer Issues
```bash
# Install Chromium dependencies (Linux)
sudo apt-get install -y libgbm-dev

# Disable sandbox (Docker)
--no-sandbox --disable-setuid-sandbox
```

### Memory Issues
- Tutup browser instance setelah screenshot
- Monitor storage/database size
- Cleanup manual jika perlu

## 📄 License

ISC License - Silakan gunakan untuk proyek pribadi atau komersial.

## 🤝 Contributing

1. Fork repository
2. Buat feature branch
3. Commit perubahan
4. Push ke branch
5. Buat Pull Request

---

**Made with ❤️ for hunt map creators**
