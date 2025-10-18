# Font Consistency Guide - Hunt Map App

## 📚 Overview
Aplikasi Hunt Map menggunakan sistem font yang konsisten di semua mode tampilan untuk memberikan pengalaman pengguna yang seragam dan profesional.

## 🎨 Font Stack

### Primary Font (Default)
```css
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Helvetica Neue', sans-serif;
```

**Karakteristik:**
- Modern system font stack
- Optimal di semua platform (Windows, macOS, Linux, Android, iOS)
- Readable dan accessible
- Digunakan untuk: body text, headings, buttons, forms

### Monospace Font (Technical Content)
```css
font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Roboto Mono', 'Courier New', monospace;
```

**Karakteristik:**
- Fixed-width font untuk code dan technical content
- Digunakan untuk: code blocks, logs, technical info

## 📦 Implementation

### Global Font File
Semua font configuration tersimpan di:
```
/public/css/global-fonts.css
```

### Include di HTML
Selalu include global-fonts.css **sebelum** stylesheet lainnya:

```html
<link rel="stylesheet" href="/css/global-fonts.css" />
<link rel="stylesheet" href="/css/styles.css" />
```

## 🎯 CSS Variables

### Font Family
- `var(--font-primary)` - Primary system font
- `var(--font-mono)` - Monospace font

### Font Sizes
- `var(--font-size-xs)` - 12px (0.75rem)
- `var(--font-size-sm)` - 14px (0.875rem)
- `var(--font-size-base)` - 16px (1rem)
- `var(--font-size-lg)` - 18px (1.125rem)
- `var(--font-size-xl)` - 20px (1.25rem)
- `var(--font-size-2xl)` - 24px (1.5rem)
- `var(--font-size-3xl)` - 30px (1.875rem)
- `var(--font-size-4xl)` - 36px (2.25rem)
- `var(--font-size-5xl)` - 48px (3rem)

### Font Weights
- `var(--font-weight-normal)` - 400
- `var(--font-weight-medium)` - 500
- `var(--font-weight-semibold)` - 600
- `var(--font-weight-bold)` - 700

### Line Heights
- `var(--line-height-tight)` - 1.25
- `var(--line-height-normal)` - 1.5
- `var(--line-height-relaxed)` - 1.75

## 📝 Usage Examples

### Basic HTML Elements
```css
body {
  font-family: var(--font-primary);
  font-size: var(--font-size-base);
  line-height: var(--line-height-normal);
}

h1 {
  font-size: var(--font-size-4xl);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
}

code {
  font-family: var(--font-mono);
  font-size: 0.9em;
}
```

### Utility Classes
```html
<!-- Primary font -->
<div class="font-primary">Regular text content</div>

<!-- Monospace font -->
<div class="font-mono">Technical or code content</div>

<!-- Font weights -->
<p class="font-normal">Normal weight</p>
<p class="font-medium">Medium weight</p>
<p class="font-semibold">Semi-bold weight</p>
<p class="font-bold">Bold weight</p>
```

## 🖥️ Files Updated

Semua file berikut sudah menggunakan konsistensi font:

### Main Pages
- ✅ `/public/index.html` - Main application
- ✅ `/public/galery.html` - Gallery page
- ✅ `/public/admin.html` - Admin dashboard
- ✅ `/public/index-backup.html` - Backup version

### Test Pages
- ✅ `/public/test.html` - Main test page
- ✅ `/public/test-share.html` - Share test
- ✅ `/public/test-sharing.html` - Sharing test
- ✅ `/public/test-share-detailed.html` - Detailed share test
- ✅ `/public/test-consistency.html` - Consistency test
- ✅ `/public/test-canvas.html` - Canvas test
- ✅ `/public/debug.html` - Debug page

### CSS Files
- ✅ `/public/css/global-fonts.css` - Global font definitions
- ✅ `/public/css/styles.css` - Main styles
- ✅ `/public/css/share-modal.css` - Share modal styles
- ✅ `/public/css/test-share-detailed.css` - Test share detailed styles

### Server Files
- ✅ `/service-server.js` - Service control panel

## 📱 Responsive Font Sizing

Font sizes automatically adjust on smaller screens:

### Tablet (≤768px)
```css
--font-size-4xl: 1.875rem (30px)
--font-size-3xl: 1.5rem (24px)
--font-size-2xl: 1.25rem (20px)
```

### Mobile (≤480px)
```css
--font-size-4xl: 1.5rem (24px)
--font-size-3xl: 1.25rem (20px)
--font-size-2xl: 1.125rem (18px)
body font-size: 0.9375rem (15px)
```

## ♿ Accessibility Features

### Font Smoothing
```css
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale;
text-rendering: optimizeLegibility;
```

### High DPI Optimization
Automatic adjustments for high-resolution displays (Retina, 4K, etc.)

### Print Styles
Optimized serif fonts for printing:
```css
@media print {
  body {
    font-family: 'Georgia', 'Times New Roman', serif;
    font-size: 12pt;
  }
}
```

## 🔧 Best Practices

### DO ✅
1. Always include `global-fonts.css` first
2. Use CSS variables for font properties
3. Use utility classes for common patterns
4. Keep monospace font for technical content only
5. Test on multiple devices and browsers

### DON'T ❌
1. Don't inline font-family styles
2. Don't use hardcoded font names
3. Don't mix different font stacks
4. Don't override system fonts unnecessarily
5. Don't forget responsive considerations

## 🧪 Testing

Test font consistency across:
- ✅ Desktop browsers (Chrome, Firefox, Edge, Safari)
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)
- ✅ Different screen sizes (Mobile, Tablet, Desktop)
- ✅ Different operating systems (Windows, macOS, Linux, iOS, Android)
- ✅ High DPI displays (Retina, 4K)
- ✅ Print preview

## 📊 Browser Support

| Browser | Support |
|---------|---------|
| Chrome | ✅ Full support |
| Firefox | ✅ Full support |
| Safari | ✅ Full support |
| Edge | ✅ Full support |
| iOS Safari | ✅ Full support |
| Chrome Mobile | ✅ Full support |
| Opera | ✅ Full support |

## 🔄 Migration Checklist

When adding new pages:
- [ ] Include `global-fonts.css` in `<head>`
- [ ] Remove inline `font-family` declarations
- [ ] Use CSS variables instead of hardcoded values
- [ ] Add utility classes where appropriate
- [ ] Test on multiple devices
- [ ] Verify accessibility

## 📞 Support

Jika ada pertanyaan atau masalah terkait font consistency:
1. Check this documentation
2. Review `/public/css/global-fonts.css`
3. Test with browser DevTools
4. Verify CSS variable usage

---

**Last Updated:** October 14, 2025  
**Version:** 1.0.0  
**Maintained by:** Hunt Map App Development Team
