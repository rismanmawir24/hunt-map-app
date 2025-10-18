# Fix: Hunt Map Not Found (Metadata Missing) - Download Error

## Tanggal: 15 Oktober 2025

## Masalah

❌ **Error saat download**: "Hunt map not found (metadata missing)"

### Penyebab:
1. Frontend menyimpan canvas edited dengan ID baru: `edited-{uuid}`
2. Backend endpoint `/api/:id/download` mencari metadata di `proses/{id}_meta.json`
3. File edited tidak punya metadata `_meta.json` (hanya di `meta.json` array)
4. Endpoint gagal karena tidak menemukan metadata

---

## Solusi yang Diimplementasikan

### A. **Endpoint `/api/:id/download`** - Perbaikan

#### Fitur Baru:
✅ **Deteksi otomatis file edited vs hunt map original**
✅ **Support download file edited tanpa metadata terpisah**
✅ **Fallback mechanism untuk file original**

#### Logika Baru:
```javascript
1. Cek apakah ID adalah edited file:
   - Cek format: "edited-{uuid}"
   - Atau cek file exists: storage/database/edited-{id}.jpg

2. Jika EDITED FILE:
   - Cari langsung di storage/database/
   - Tidak perlu metadata _meta.json
   - Ambil shareMessage dari meta.json array

3. Jika ORIGINAL HUNT MAP:
   - Load metadata dari proses/{id}_meta.json
   - Cari file berdasarkan metadata (with_note, preview, raw, dll)
   
4. Download & compress file yang ditemukan
```

#### Code Changes:
```javascript
app.get('/api/:id/download', async (req, res) => {
  const { id } = req.params;
  
  // ✅ NEW: Deteksi edited file
  const isEditedFile = id.startsWith('edited-') || 
                       fs.existsSync(path.join(BACKUP_DIR, `edited-${id}.jpg`));
  
  let candidateFiles = [];
  
  if (isEditedFile) {
    // ✅ NEW: Handle edited files
    const editedFilename = id.startsWith('edited-') ? `${id}.jpg` : `edited-${id}.jpg`;
    const editedPath = path.join(BACKUP_DIR, editedFilename);
    
    if (fs.existsSync(editedPath)) {
      candidateFiles.push({ path: editedPath, filename: editedFilename });
    }
  } else {
    // Original: Handle hunt map with metadata
    const metadata = loadHuntMeta(id);
    // ... load dari metadata
  }
  
  // ... compress & download
});
```

---

### B. **Endpoint `/api/:id/share`** - Perbaikan

#### Fitur Baru:
✅ **Support share edited files**
✅ **Ambil share message dari meta.json array**
✅ **Fallback ke generic message jika tidak ada metadata**

#### Logika Baru:
```javascript
1. Cek apakah ID adalah edited file

2. Jika EDITED FILE:
   - Load meta dari storage/database/meta.json (array)
   - Cari entry dengan filename matching
   - Generate shareMessage dari originalUrl + note
   - Fallback ke generic message jika tidak ada

3. Jika ORIGINAL HUNT MAP:
   - Load metadata dari proses/{id}_meta.json
   - Generate shareMessage seperti biasa
```

---

### C. **Endpoint `/api/:id/share-image`** - Perbaikan

#### Sama seperti endpoint download dan share:
✅ Deteksi edited file
✅ Load dari storage/database/ langsung
✅ Support metadata dari meta.json array

#### Bug Fix:
❌ **Bug**: Missing closing brace pada `if (metadata.preview_filename)`
❌ **Bug**: Duplicate `shareMessage` generation

✅ **Fixed**:
- Tambah closing brace untuk else block
- Hapus duplikasi shareMessage
- Syntax error resolved

---

## File Structure

### Sebelum (Original Hunt Map):
```
proses/
  ├─ {uuid}_meta.json          ← Metadata individual
  ├─ {uuid}_raw.jpg
  └─ {uuid}_with_note.jpg

Endpoint: /api/{uuid}/download
Looks for: proses/{uuid}_meta.json ✅
```

### Setelah (Edited Canvas):
```
storage/database/
  ├─ meta.json                 ← Array of all metadata
  ├─ edited-{uuid}.jpg         ← File WITH arrows
  └─ download_xxx.jpg

Endpoint: /api/edited-{uuid}/download
Looks for:
  1. storage/database/edited-{uuid}.jpg ✅
  2. Metadata from meta.json array ✅
```

---

## Testing

### Test Download Edited File

1. **Buat screenshot baru**
2. **Gambar panah** di canvas
3. **Klik Download** 🟠
4. **Backend**:
   ```
   POST /api/save-edited
   → File saved: edited-abc123.jpg
   → ID returned: abc123
   
   GET /api/abc123/download
   → Detected: edited file ✅
   → Found: storage/database/edited-abc123.jpg ✅
   → Compressed & downloaded ✅
   ```

### Test Share Edited File

1. **Buat screenshot & gambar panah**
2. **Klik Share** 🔵
3. **Backend**:
   ```
   POST /api/save-edited
   → File saved: edited-xyz789.jpg
   
   GET /api/xyz789/share
   → Detected: edited file ✅
   → Found metadata in meta.json array ✅
   → Generated share links ✅
   ```

### Test Original Hunt Map (Backward Compatible)

1. **Download/share tanpa edit panah**
2. **Backend tetap menggunakan metadata original** ✅
3. **Tidak ada breaking changes** ✅

---

## Changes Summary

### server.js

| Endpoint | Line | Change |
|----------|------|--------|
| `/api/:id/download` | ~1620 | ✅ Add edited file detection |
| `/api/:id/share` | ~1650 | ✅ Add edited file support |
| `/api/:id/share-image` | ~1705 | ✅ Add edited file support + fix syntax error |

### Key Changes:

1. ✅ **Edited file detection**:
   ```javascript
   const isEditedFile = id.startsWith('edited-') || 
                        fs.existsSync(path.join(BACKUP_DIR, `edited-${id}.jpg`));
   ```

2. ✅ **Direct file lookup** untuk edited files:
   ```javascript
   const editedFilename = id.startsWith('edited-') ? `${id}.jpg` : `edited-${id}.jpg`;
   const editedPath = path.join(BACKUP_DIR, editedFilename);
   ```

3. ✅ **Metadata from array** untuk edited files:
   ```javascript
   const metaArray = loadMeta();
   const editedMeta = metaArray.find(m => m.filename === editedFilename);
   ```

---

## Error Resolution

### Before:
```
GET /api/abc123/download
→ loadHuntMeta(abc123)
→ Looking for: proses/abc123_meta.json
→ Not found! ❌
→ Error: Hunt map not found (metadata missing)
```

### After:
```
GET /api/abc123/download
→ Detect: edited-abc123.jpg exists? YES ✅
→ isEditedFile = true
→ Load file: storage/database/edited-abc123.jpg ✅
→ Compress & download ✅
→ Success! 🎉
```

---

## Backward Compatibility

✅ **Original hunt maps tetap berfungsi**
✅ **Endpoint lama tidak berubah behavior**
✅ **Hanya menambahkan logika baru untuk edited files**
✅ **No breaking changes**

---

## Error 502 pada qr-drive.uk

### Status:
- ⚠️ Cloudflare Tunnel berjalan tapi 502 error
- ✅ Server lokal berjalan normal (localhost:8947)
- ⚠️ Perlu restart Cloudflare Tunnel service

### Solusi:
```powershell
# Stop tunnel
Stop-Service -Name "cloudflared"

# Start tunnel
Start-Service -Name "cloudflared"

# Atau restart tunnel
Restart-Service -Name "cloudflared"

# Check status
Get-Service -Name "cloudflared"
```

### Alternative:
Jika service tidak ada, jalankan tunnel manual:
```powershell
cloudflared tunnel run hunt-map-tunnel
```

---

## Production Checklist

- [x] Syntax error fixed
- [x] Server running without errors
- [x] Download edited files works
- [x] Share edited files works
- [x] Original hunt maps still work (backward compatible)
- [x] Error handling improved
- [x] Console logs added for debugging
- [ ] Cloudflare Tunnel 502 - needs restart

---

**Status**: ✅ **FIXED & RUNNING**
**Server**: http://localhost:8947
**Tunnel**: qr-drive.uk (needs restart untuk fix 502)
**Version**: 1.2.1
