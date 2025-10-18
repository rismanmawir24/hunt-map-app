# 🔗 GOOGLE MAPS TO IMAGE - SKEMA RINGKAS

## INPUT → OUTPUT
```
Google Maps URL → Screenshot JPG (690x960)
```

## JENIS URL DIDUKUNG
1. **Standard Maps:** `https://www.google.com/maps/@lat,lng,zoom`
2. **Street View:** `https://www.google.com/maps/@lat,lng,zoom,yaw,pitch`  
3. **Short Links:** `https://maps.app.goo.gl/xxxxx` (auto-expand)

## PROSES 4 LANGKAH

### 1. VALIDASI URL
```javascript
/google\.com|maps\.app\.goo\.gl|maps\.google|streetview/i.test(url)
```

### 2. EXPAND SHORT URL
```javascript
fetch(shortUrl, {redirect: 'manual'}) → get location header
```

### 3. SCREENSHOT PUPPETEER  
```javascript
page.goto(url) → page.screenshot() → save as UUID.jpg
```

### 4. OVERLAY + EXPORT
```javascript
Canvas(690x960) + Arrow + TextBox → JPEG download
```

## KOORDINAT SYSTEM

**Preview (Relative)**
```javascript
xPct = clickX / imageWidth
yPct = clickY / imageHeight  
```

**Export (Canvas)**
```javascript
canvasX = (originalX - cropX) / cropWidth * 690
canvasY = (originalY - cropY) / cropHeight * 960
```

## API ENDPOINTS

**Screenshot:** `POST /api/screenshot`
```json
{"url": "maps_url"} → {"file": "/screenshots/uuid.jpg"}
```

**Save:** `POST /api/save-composition`  
```json
{"imageBase64": "data:image/jpeg...", "sourceUrl": "...", "locationLabel": "..."}
```

## OVERLAY SPECS

**Arrow:**
- Color: `#ef4444` (red)
- Width: `8px` 
- Default: `-45°` (rotatable)
- Format: SVG → Canvas

**TextBox:**  
- Position: Bottom-left (20px, 20px)
- Style: Brown bg, white text
- Header: "NOTED" + user content

## ERROR HANDLING

**URL Invalid:** Check regex pattern
**Timeout:** 60s limit dengan fallback
**Screenshot Fail:** Retry atau manual fallback

## TECH STACK
- Backend: Node.js + Express + Puppeteer
- Frontend: Vanilla JS + Canvas + SVG  
- Storage: Local files + 7-day cleanup

## USAGE FLOW
```
1. Input Google Maps URL
2. Validate & expand if needed
3. Generate screenshot via Puppeteer
4. User clicks to place arrow
5. Add text note (optional)
6. Export as portrait JPG (690x960)
7. Download & save backup
```

## OUTPUT FILE
- **Format:** JPEG (90% quality)
- **Size:** 690x960 pixels (portrait)
- **Name:** UUID.jpg 
- **Storage:** `/storage/database/`
- **Cleanup:** Auto-delete after 7 days

---
**🎯 RESULT:** Any Google Maps link becomes downloadable hunt map image!