# 📋 SKEMA ATURAN GOOGLE MAPS TO IMAGE

## 🎯 **KONSEP DASAR**

**Input:** Link Google Maps → **Output:** Screenshot JPG (690x960 portrait)

## 🔗 **JENIS LINK YANG DIDUKUNG**

### 1. **Google Maps Standard**
```
https://www.google.com/maps/@lat,lng,zoom/data=...
https://maps.google.com/maps?q=location
```

### 2. **Street View**
```
https://www.google.com/maps/@lat,lng,zoom,yaw,pitch,fov/data=...
```

### 3. **Short Links (Auto-Expand)**
```
https://maps.app.goo.gl/xxxxx
https://goo.gl/maps/xxxxx
```

## ⚙️ **PROSES KONVERSI**

### **Step 1: URL Validation**
```javascript
// Regex pattern untuk validasi
/google\.com|maps\.app\.goo\.gl|maps\.google|goo\.gl\/maps|streetview/i
```

### **Step 2: Short URL Expansion** 
```javascript
// Auto-expand short links menggunakan fetch
const response = await fetch(shortUrl, { redirect: 'manual' });
const expandedUrl = response.headers.get('location');
```

### **Step 3: Screenshot Generation**
```javascript
// Puppeteer configuration
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 800 });
await page.goto(expandedUrl, { waitUntil: 'networkidle0', timeout: 60000 });
```

### **Step 4: Image Processing**
```javascript
// Portrait crop (690x960) centered pada arrow point
const canvas = document.createElement('canvas');
canvas.width = 690;
canvas.height = 960;
```

## 🎨 **OVERLAY SYSTEM**

### **Arrow Placement**
- **Posisi:** Click/touch coordinates
- **Angle:** Default -45° (dapat dirotasi)
- **Style:** Red (#ef4444), 8px width
- **Format:** SVG preview → Canvas export

### **Text Box (NOTED)**
- **Posisi:** Fixed bottom-left (20px, 20px)
- **Style:** Brown background, white text
- **Format:** Header "NOTED" + user content

## 📐 **COORDINATE SYSTEM**

### **Preview (SVG)**
```javascript
// Relative to displayed image
const xPct = clickX / imageWidth;
const yPct = clickY / imageHeight;
```

### **Canvas Export**
```javascript
// Convert to canvas coordinates
const canvasX = (originalX - cropX) / cropWidth * targetWidth;
const canvasY = (originalY - cropY) / cropHeight * targetHeight;
```

## 🔄 **API ENDPOINTS**

### **1. Screenshot API**
```
POST /api/screenshot
Body: { url: "google_maps_url" }
Response: { file: "/screenshots/uuid.jpg" }
```

### **2. Save Composition API**
```
POST /api/save-composition  
Body: { imageBase64: "data:image/jpeg...", sourceUrl: "...", locationLabel: "..." }
Response: { filename: "uuid.jpg" }
```

## 📱 **MOBILE OPTIMIZATION**

### **Touch Events**
```javascript
// Support pointer events untuk cross-device
element.addEventListener('pointerdown', handler);
element.addEventListener('pointermove', handler);
element.addEventListener('pointerup', handler);
```

### **Responsive Design**
```css
/* Mobile-first approach */
@media (min-width: 768px) { /* Desktop styles */ }
```

## 🛠️ **ERROR HANDLING**

### **URL Validation**
```javascript
if (!/google\.com|maps\.app\.goo\.gl/i.test(url)) {
  throw new Error('URL harus berupa link Google Maps yang valid');
}
```

### **Screenshot Timeout**
```javascript
try {
  await page.goto(url, { timeout: 60000 });
} catch (error) {
  if (error.name === 'TimeoutError') {
    // Fallback handling
  }
}
```

## 📦 **OUTPUT SPECIFICATIONS**

### **File Format**
- **Type:** JPEG
- **Quality:** 0.9 (90%)
- **Dimensions:** 690x960 pixels (portrait)
- **Naming:** UUID.jpg

### **Metadata**
- **Source URL:** Original Google Maps link
- **Creation Time:** ISO timestamp
- **Location Label:** User-provided note

## 🚀 **USAGE EXAMPLE**

```javascript
// 1. Input validation
const isValid = validateGoogleMapsUrl(inputUrl);

// 2. Screenshot generation
const screenshot = await generateScreenshot(inputUrl);

// 3. Arrow placement
const arrow = placeArrow(clickX, clickY, angle);

// 4. Export composition
const finalImage = await exportToJPG({
  base: screenshot,
  arrows: [arrow],
  textBox: userNote
});
```

## 🔧 **TECHNICAL STACK**

- **Backend:** Node.js + Express + Puppeteer
- **Frontend:** Vanilla JS + Canvas API + SVG
- **Storage:** Local filesystem dengan cron cleanup
- **URL Processing:** node-fetch untuk expansion

## ⚡ **PERFORMANCE TIPS**

1. **Cache Screenshots:** Reuse untuk URL yang sama
2. **Lazy Loading:** Load images on demand
3. **Compression:** Optimize JPEG quality vs size
4. **Cleanup:** Auto-delete files >7 days
5. **Error Recovery:** Graceful fallbacks untuk timeout

---

**🎯 HASIL AKHIR:** Link Google Maps → Interactive Screenshot → Downloadable JPG Hunt Map