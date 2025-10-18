# Hunt Map App - Storage & Archive System

## 📁 Struktur Penyimpanan

### 1. Folder `storage/database/`
Lokasi: `C:\Projects\hunt-map-app\storage\database\`

**Digunakan untuk:**
- 🏁 **Gambar final** yang telah selesai diproses (dengan arrow dan note)
- 📥 **Gambar yang telah didownload** - arsip otomatis saat user download
- 📤 **Gambar yang telah dibagikan** - arsip otomatis saat sharing ke platform
- 📄 **File metadata** (`meta.json` dan `{id}_meta.json`)

**Format file:**
- `{id}.jpg` - Gambar final hunt map
- `downloaded_{timestamp}_{original_filename}` - Gambar yang didownload
- `shared_{timestamp}_{original_filename}` - Gambar yang dibagikan
- `{id}_meta.json` - Metadata individual
- `meta.json` - Database aktivitas global

### 2. Folder `proses/`
Lokasi: `C:\Projects\hunt-map-app\proses\`

**Digunakan untuk:**
- 🔄 **File sementara** selama proses pembuatan hunt map
- 🖼️ **Screenshot raw** dari Google Maps
- 📝 **Preview dengan note** sebelum finalisasi
- ⏰ **Auto-cleanup** setiap 30 menit (file > 60 menit dihapus)

**Format file:**
- `{id}_raw.jpg` - Screenshot mentah
- `{id}_preview.jpg` - Preview resize 600x970
- `{id}_with_note.jpg` - Dengan note box
- `{id}_meta.json` - Metadata sementara

## 🔄 Automatic Archiving System

### 1. Download Archiving
Ketika user mengdownload gambar hunt map:
```
1. File diteruskan ke user untuk download
2. Otomatis disalin ke storage/database/ dengan nama:
   downloaded_{timestamp}_{original_filename}
3. Metadata disimpan untuk tracking
4. File sementara dihapus setelah 1 detik delay
```

### 2. Share Archiving
Ketika user membagikan gambar ke platform:
```
1. Platform: WhatsApp, Telegram, Facebook, Instagram, Twitter
2. Jika gambar belum final, otomatis diarsipkan dengan nama:
   shared_{timestamp}_{original_filename}
3. Metadata sharing disimpan (platform, waktu, URL)
4. Link direct ke platform social media
```

### 3. Finalization Archiving
Ketika hunt map diselesaikan (arrow + note):
```
1. Gambar final disimpan sebagai {id}.jpg
2. Metadata lengkap disimpan
3. File masuk ke global metadata untuk tracking
```

## 📊 API Endpoints untuk Management

### 1. Monitoring Storage
```bash
GET /status
# Menampilkan status folder proses/ dan storage/database/
# - Jumlah file, ukuran total, daftar file dengan age
```

### 2. Archive Management
```bash
GET /api/archive?type=downloaded&limit=50
# List file yang diarsipkan
# type: downloaded | shared_text | shared_image | finalized | all

GET /api/archive?type=shared_image&limit=100
# List gambar yang dibagikan ke platform
```

### 3. Archive Cleanup
```bash
POST /api/archive/cleanup
Content-Type: application/json
{
  "days_old": 30,
  "type": "downloaded",
  "dry_run": true
}
# Hapus file arsip yang lebih lama dari X hari
# dry_run: true untuk simulasi tanpa hapus
```

### 4. Statistics & Analytics
```bash
GET /api/stats?days=7
# Statistik aktivitas 7 hari terakhir:
# - Downloads, shares per platform
# - Breakdown harian
# - Top shared items
```

## 🧹 Auto-Cleanup Schedule

### Folder `proses/` (File Sementara)
- ⏰ **Interval**: Setiap 30 menit
- 🗑️ **Hapus**: File lebih lama dari 60 menit
- 📝 **Log**: Aktifitas cleanup tercatat di console

### Folder `storage/database/` (Arsip)
- 📦 **Manual**: Gunakan API `/api/archive/cleanup`
- ⚙️ **Konfigurasi**: Atur retention policy sesuai kebutuhan
- 💾 **Backup**: Disarankan backup berkala ke cloud storage

## 📈 Metadata Tracking

### Global Meta (`storage/database/meta.json`)
Menyimpan tracking untuk:
```json
{
  "id": "download_1729785600000",
  "type": "downloaded",
  "original_filename": "abc123_with_note.jpg",
  "archived_filename": "downloaded_1729785600000_abc123_with_note.jpg",
  "downloaded_at": "2024-10-24T12:00:00.000Z",
  "source_id": "abc123"
}
```

```json
{
  "id": "share_1729785700000",
  "type": "shared_image",
  "platform": "whatsapp",
  "original_filename": "abc123_with_note.jpg",
  "archived_filename": "shared_1729785700000_abc123_with_note.jpg",
  "shared_at": "2024-10-24T12:01:40.000Z",
  "source_id": "abc123",
  "message": "Hunt map shared text..."
}
```

## 🔧 Configuration

### Environment Variables
```bash
# Tidak ada env vars khusus - menggunakan default paths:
STORAGE_DIR = ./storage
BACKUP_DIR = ./storage/database
PROSES_DIR = ./proses
```

### Customization
Edit di `server.js`:
```javascript
// Cleanup interval (default: 30 menit)
cron.schedule('*/30 * * * *', () => { ... });

// Cleanup threshold (default: 60 menit)
cleanupProsesFiles(60);

// Archive retention (gunakan API cleanup)
POST /api/archive/cleanup { "days_old": 30 }
```

## 🚀 Best Practices

1. **Monitor Storage Size**
   - Periksa `/status` secara berkala
   - Setup alert jika ukuran > threshold

2. **Backup Strategy**
   - Backup `storage/database/` ke cloud storage
   - Export `meta.json` untuk restore metadata

3. **Cleanup Schedule**
   - Jalankan archive cleanup bulanan
   - Keep downloaded files 30-90 hari
   - Keep shared files sesuai compliance requirement

4. **Performance**
   - Folder `proses/` akan otomatis bersih
   - Monitor folder `storage/database/` untuk growth
   - Index `meta.json` jika perlu query performance