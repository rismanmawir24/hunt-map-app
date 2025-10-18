// server.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
// Lightweight shared-browser wrapper to avoid cold-launch on each request
let __HM_SHARED_BROWSER = null;
const __hm_realLaunch = puppeteer.launch.bind(puppeteer);
puppeteer.launch = async function patchedLaunch(opts) {
  try {
    if (__HM_SHARED_BROWSER && typeof __HM_SHARED_BROWSER.isConnected === 'function' && __HM_SHARED_BROWSER.isConnected()) {
      return __HM_SHARED_BROWSER;
    }
  } catch (_) { /* ignore */ }

  const browser = await __hm_realLaunch(opts);
  // Prevent frequent shutdowns: make close() a no-op to keep instance warm
  try {
    const realClose = browser.close.bind(browser);
    browser.close = async () => { /* keep shared browser alive */ };
    browser.on('disconnected', () => {
      try { browser.close = realClose; } catch (_) {}
      __HM_SHARED_BROWSER = null;
    });
  } catch (_) { /* ignore */ }

  __HM_SHARED_BROWSER = browser;
  return browser;
};
let compression = null;
try { compression = require('compression'); } catch (_) { /* optional */ }
const { v4: uuidv4 } = require('uuid');
const bodyParser = require('body-parser');
const cors = require('cors');
const cron = require('node-cron');
const fetch = require('node-fetch');
const { createCanvas, loadImage } = require('canvas');

const PORT = process.env.PORT || 8947;
const STORAGE_DIR = path.join(__dirname, 'storage');
const BACKUP_DIR = path.join(STORAGE_DIR, 'database');
const PROSES_DIR = path.join(__dirname, 'proses');
const META_FILE = path.join(BACKUP_DIR, 'meta.json');

// Puppeteer configuration - Fix cache path issue for Windows Service
// Use default user cache directory (where npx puppeteer browsers install chrome puts it)
// Only override if running as system service
const os = require('os');
const defaultCacheDir = path.join(os.homedir(), '.cache', 'puppeteer');
const PUPPETEER_CACHE_DIR = process.env.PUPPETEER_CACHE_DIR || defaultCacheDir;

// Ensure cache directory exists
if (!fs.existsSync(PUPPETEER_CACHE_DIR)) {
  fs.mkdirSync(PUPPETEER_CACHE_DIR, { recursive: true });
}

// Set Puppeteer cache directory
process.env.PUPPETEER_CACHE_DIR = PUPPETEER_CACHE_DIR;
console.log(`[puppeteer] Cache directory: ${PUPPETEER_CACHE_DIR}`);

// Helper function to get Puppeteer launch options
function getPuppeteerLaunchOptions() {
  const options = {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--disable-gpu'
    ]
  };

  // 1) Respect explicit env override
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) {
    options.executablePath = envPath;
    console.log(`[puppeteer] Using browser from PUPPETEER_EXECUTABLE_PATH: ${envPath}`);
    return options;
  }

  // 2) Try common Chrome/Edge locations on Windows
  const possiblePaths = [
    // Google Chrome
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : null),
    (process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe') : null),
    // Microsoft Edge (Chromium)
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);

  for (const browserPath of possiblePaths) {
    try {
      if (fs.existsSync(browserPath)) {
        options.executablePath = browserPath;
        console.log(`[puppeteer] Using system browser: ${browserPath}`);
        return options;
      }
    } catch (_) {}
  }

  // 3) Fallback: rely on bundled Chromium (will fail if not downloaded)
  console.warn('[puppeteer] No system Chrome/Edge found and no PUPPETEER_EXECUTABLE_PATH set. Falling back to bundled Chromium.');
  console.warn('[puppeteer] If this fails, install Chrome or set PUPPETEER_EXECUTABLE_PATH. See https://pptr.dev/guides/configuration');
  return options;
}

// ensure directories exist
if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR);
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR);
if (!fs.existsSync(PROSES_DIR)) fs.mkdirSync(PROSES_DIR);

// load meta
let meta = [];
if (fs.existsSync(META_FILE)) {
  try { meta = JSON.parse(fs.readFileSync(META_FILE)); } catch (e) { meta = []; }
}
function saveMeta() { fs.writeFileSync(META_FILE, JSON.stringify(meta, null, 2)); }

// Helper: safely load meta array from disk; fallback to in-memory `meta`
function loadMeta() {
  try {
    if (fs.existsSync(META_FILE)) {
      const data = fs.readFileSync(META_FILE, 'utf8');
      const arr = JSON.parse(data);
      if (Array.isArray(arr)) return arr;
    }
  } catch (e) {
    console.warn('[meta] Failed to load meta from disk, using in-memory copy:', e.message);
  }
  return Array.isArray(meta) ? meta : [];
}

// Cleanup functions for proses files
function cleanupProsesFiles(olderThanMinutes = 60) {
  try {
    console.log(`[cleanup] Starting cleanup for files older than ${olderThanMinutes} minutes...`);
    
    const files = fs.readdirSync(PROSES_DIR);
    let deletedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(PROSES_DIR, file);
      const stats = fs.statSync(filePath);
      const ageInMinutes = (Date.now() - stats.mtime) / (1000 * 60);
      
      if (ageInMinutes > olderThanMinutes) {
        fs.unlinkSync(filePath);
        deletedCount++;
        console.log(`[cleanup] Deleted: ${file} (age: ${Math.round(ageInMinutes)} minutes)`);
      }
    }
    
    console.log(`[cleanup] Cleanup completed. Deleted ${deletedCount} files.`);
  } catch (error) {
    console.error(`[cleanup] Error during cleanup:`, error.message);
  }
}

function cleanupSpecificFiles(id) {
  try {
    console.log(`[cleanup] Cleaning up files for ID: ${id}`);
    
    const patterns = [
      `${id}_raw.jpg`,
      `${id}_preview.jpg`, 
      `${id}_with_note.jpg`,
      `${id}_meta.json`
    ];
    
    let deletedCount = 0;
    for (const pattern of patterns) {
      const filePath = path.join(PROSES_DIR, pattern);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        deletedCount++;
        console.log(`[cleanup] Deleted: ${pattern}`);
      }
    }
    
    console.log(`[cleanup] Cleaned up ${deletedCount} files for ID: ${id}`);
  } catch (error) {
    console.error(`[cleanup] Error cleaning up files for ID ${id}:`, error.message);
  }
}

// Cleanup storage files older than specified days
function cleanupStorageFiles(olderThanDays = 7) {
  try {
    console.log(`[storage-cleanup] Starting cleanup for files older than ${olderThanDays} days...`);
    
    const files = fs.readdirSync(BACKUP_DIR).filter(f => f.endsWith('.jpg'));
    let deletedCount = 0;
    let deletedSize = 0;
    
    for (const file of files) {
      const filePath = path.join(BACKUP_DIR, file);
      const stats = fs.statSync(filePath);
      const ageInDays = (Date.now() - stats.mtime) / (1000 * 60 * 60 * 24);
      
      if (ageInDays > olderThanDays) {
        const fileSize = stats.size;
        fs.unlinkSync(filePath);
        deletedCount++;
        deletedSize += fileSize;
        console.log(`[storage-cleanup] Deleted: ${file} (age: ${Math.round(ageInDays)} days, size: ${Math.round(fileSize/1024)}KB)`);
        
        // Remove from meta
        meta = meta.filter(m => m.archived_filename !== file && m.filename !== file);
      }
    }
    
    if (deletedCount > 0) {
      saveMeta();
      console.log(`[storage-cleanup] Cleanup completed. Deleted ${deletedCount} files (${Math.round(deletedSize/1024/1024)}MB).`);
    } else {
      console.log(`[storage-cleanup] No files to cleanup.`);
    }
  } catch (error) {
    console.error(`[storage-cleanup] Error during storage cleanup:`, error.message);
  }
}

// Ensure output JPG stays under desired size (default 1 MB) by adjusting quality and width
async function ensureUnder1MB(inputPath, options = {}) {
  const MAX_BYTES = options.maxBytes || 1024 * 1024; // 1 MB
  const qualitySteps = options.qualitySteps || [0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4];
  const widthSteps = options.widthSteps || [null, 1200, 1080, 960, 900, 840, 780, 720, 680, 640, 600, 560, 520, 480, 420, 360, 320];

  const sourceImage = await loadImage(inputPath);
  const originalWidth = sourceImage.width || 600;
  const originalHeight = sourceImage.height || 970;

  let attempts = 0;
  let lastAttemptInfo = null;

  for (const widthLimit of widthSteps) {
    const targetWidth = widthLimit ? Math.min(widthLimit, originalWidth) : originalWidth;
    const scale = targetWidth / originalWidth;
    const targetHeight = Math.max(1, Math.round(originalHeight * scale));

    const canvas = createCanvas(targetWidth, targetHeight);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(sourceImage, 0, 0, targetWidth, targetHeight);

    for (const quality of qualitySteps) {
      attempts += 1;
      const buffer = canvas.toBuffer('image/jpeg', { quality });
      const size = buffer.length;

      const attemptInfo = {
        width: targetWidth,
        height: targetHeight,
        quality,
        size,
        attempts
      };
      lastAttemptInfo = attemptInfo;

      if (size <= MAX_BYTES) {
        return { buffer, info: attemptInfo };
      }
    }
  }

  const error = new Error('Unable to compress image under 1 MB, please adjust source image.');
  error.code = 'SIZE_LIMIT_EXCEEDED';
  error.info = lastAttemptInfo;
  throw error;
}

// Helper: load metadata from proses or storage, fallback to inferred
function loadHuntMeta(id) {
  const prosesMetaPath = path.join(PROSES_DIR, `${id}_meta.json`);
  const storageMetaPath = path.join(BACKUP_DIR, `${id}_meta.json`);
  let metadata = null;

  try {
    if (fs.existsSync(prosesMetaPath)) {
      metadata = JSON.parse(fs.readFileSync(prosesMetaPath, 'utf8'));
      metadata.__meta_source = 'proses';
      return metadata;
    }
  } catch (_) {}

  try {
    if (fs.existsSync(storageMetaPath)) {
      metadata = JSON.parse(fs.readFileSync(storageMetaPath, 'utf8'));
      metadata.__meta_source = 'storage';
      return metadata;
    }
  } catch (_) {}

  // Infer minimal metadata from existing files if possible
  const inferred = { id, __meta_source: 'inferred' };
  const finalPath = path.join(BACKUP_DIR, `${id}.jpg`);
  if (fs.existsSync(finalPath)) {
    inferred.final_filename = `${id}.jpg`;
    return inferred;
  }

  const candidates = [
    { key: 'with_note_filename', file: `${id}_with_note.jpg`, dir: PROSES_DIR },
    { key: 'preview_filename',   file: `${id}_preview.jpg`,   dir: PROSES_DIR },
    { key: 'raw_filename',       file: `${id}_raw.jpg`,       dir: PROSES_DIR }
  ];
  for (const c of candidates) {
    const fp = path.join(c.dir, c.file);
    if (fs.existsSync(fp)) {
      inferred[c.key] = c.file;
      return inferred;
    }
  }
  return null;
}

// Schedule automatic cleanup every 30 minutes
setInterval(() => {
  cleanupProsesFiles(60); // Delete files older than 60 minutes
}, 30 * 60 * 1000); // Run every 30 minutes

// Schedule storage cleanup once a day at 2 AM
setInterval(() => {
  cleanupStorageFiles(7); // Delete files older than 7 days (1 week)
}, 24 * 60 * 60 * 1000); // Run every 24 hours

// Initial cleanup on server start
setTimeout(() => {
  cleanupProsesFiles(30); // Delete files older than 30 minutes on startup
  cleanupStorageFiles(7); // Delete storage files older than 7 days on startup
}, 5000); // Wait 5 seconds after server start

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true }));

// Enable gzip/deflate if available
if (compression) {
  app.use(compression());
}

// serve static front-end with caching for assets
app.use('/', express.static(path.join(__dirname, 'public'), {
  etag: true,
  lastModified: true,
  maxAge: '7d',
  immutable: false
}));
app.use('/storage', express.static(STORAGE_DIR, { etag: true, lastModified: true }));
app.use('/proses', express.static(PROSES_DIR, { etag: true, lastModified: true }));

// route for galery (without .html)
app.get('/galery', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'galery.html'));
});

// route for test page
app.get('/test', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'test.html'));
});

// route for admin page
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});


  // ==========================================
  // DOWNLOAD & SHARE HANDLERS
  // All downloaded/shared files will be archived to storage/database/
  // with 1 MB size limit and automatic cleanup (7 days).
  // ==========================================
// Manual cleanup endpoint
app.post('/cleanup', (req, res) => {
  try {
    const { minutes = 60 } = req.body;
    cleanupProsesFiles(minutes);
    res.json({ success: true, message: `Cleanup completed for files older than ${minutes} minutes` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual storage cleanup endpoint
app.post('/cleanup/storage', (req, res) => {
  try {
    const { days = 7 } = req.body;
    cleanupStorageFiles(days);
    res.json({ 
      success: true, 
      message: `Storage cleanup completed for files older than ${days} days (${days * 24} hours)` 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/:id/download - Generate downloadable JPG (<=1 MB) and archive it
app.get('/api/:id/download', async (req, res) => {
  const { id } = req.params;

  try {
    // Check if this is an edited file (format: edited-uuid or just uuid)
    const isEditedFile = id.startsWith('edited-') || fs.existsSync(path.join(BACKUP_DIR, `edited-${id}.jpg`));
    
    let candidateFiles = [];
    
    if (isEditedFile) {
      // For edited files, look directly in BACKUP_DIR
      const editedFilename = id.startsWith('edited-') ? `${id}.jpg` : `edited-${id}.jpg`;
      const editedPath = path.join(BACKUP_DIR, editedFilename);
      
      if (fs.existsSync(editedPath)) {
        candidateFiles.push({
          path: editedPath,
          filename: editedFilename
        });
        console.log(`[download] Found edited file: ${editedFilename}`);
      }
    } else {
      // For hunt map files, use metadata
      const metadata = loadHuntMeta(id);
      if (!metadata) {
        return res.status(404).json({ error: 'Hunt map not found (metadata missing)' });
      }

      if (metadata.final_filename) {
        candidateFiles.push({
          path: path.join(BACKUP_DIR, metadata.final_filename),
          filename: metadata.final_filename
        });
      }
      // Direct final JPG if present (inferred case)
      const directFinalPath = path.join(BACKUP_DIR, `${id}.jpg`);
      if (!metadata.final_filename && fs.existsSync(directFinalPath)) {
        candidateFiles.push({ path: directFinalPath, filename: `${id}.jpg` });
      }
      if (metadata.with_note_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.with_note_filename),
          filename: metadata.with_note_filename
        });
      }
      if (metadata.preview_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.preview_filename),
          filename: metadata.preview_filename
        });
      }
      if (metadata.raw_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.raw_filename),
          filename: metadata.raw_filename
        });
      }
    }

    const existingSource = candidateFiles.find(file => file.path && fs.existsSync(file.path));
    if (!existingSource) {
      return res.status(404).json({ error: 'Source image not found for download' });
    }

    let compressed;
    try {
      compressed = await ensureUnder1MB(existingSource.path);
    } catch (compressionError) {
      if (compressionError.code === 'SIZE_LIMIT_EXCEEDED') {
        return res.status(413).json({
          error: 'Unable to prepare download under 1 MB. Please adjust your image or note and try again.',
          details: compressionError.info
        });
      }
      throw compressionError;
    }

    // For edited files, use the existing file directly without creating a duplicate
    if (isEditedFile && existingSource.path.includes('edited-')) {
      console.log(`[download] Using existing edited file: ${existingSource.filename}`);
      
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Disposition', `attachment; filename="${existingSource.filename}"`);
      res.setHeader('Content-Length', compressed.buffer.length);
      return res.send(compressed.buffer);
    }

    // For non-edited files, create archive copy
    const timestamp = Date.now();
    const archivedFilename = `download_${id}_${timestamp}.jpg`;
    const archivePath = path.join(BACKUP_DIR, archivedFilename);
    fs.writeFileSync(archivePath, compressed.buffer);

    const downloadMeta = {
      id: `download_${timestamp}`,
      source_id: id,
      type: 'downloaded',
      platform: 'direct',
      archived_filename: archivedFilename,
      original_filename: existingSource.filename,
      downloaded_at: new Date().toISOString(),
      file_size_kb: Math.round(compressed.buffer.length / 1024),
      width: compressed.info?.width,
      height: compressed.info?.height,
      quality: compressed.info?.quality
    };

    meta.push(downloadMeta);
    saveMeta();

    console.log(`[download] Archived backup ${archivedFilename} (${downloadMeta.file_size_kb}KB, quality=${downloadMeta.quality})`);

    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Length', compressed.buffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="huntmap-${id}.jpg"`);
    return res.send(compressed.buffer);
  } catch (error) {
    console.error('[download] Error preparing file:', error);
    return res.status(500).json({ error: 'Failed to prepare download' });
  }
});

// Status endpoint untuk monitoring
app.get('/status', (req, res) => {
  try {
    const prosesFiles = fs.readdirSync(PROSES_DIR);
    const storageFiles = fs.readdirSync(BACKUP_DIR).filter(f => f.endsWith('.jpg'));
    
    const prosesSize = prosesFiles.reduce((total, file) => {
      const filePath = path.join(PROSES_DIR, file);
      if (fs.existsSync(filePath)) {
        return total + fs.statSync(filePath).size;
      }
      return total;
    }, 0);
    
    const storageSize = storageFiles.reduce((total, file) => {
      const filePath = path.join(BACKUP_DIR, file);
      if (fs.existsSync(filePath)) {
        return total + fs.statSync(filePath).size;
      }
      return total;
    }, 0);
    
    res.json({
      server: 'Hunt Map App',
      uptime: process.uptime(),
      proses_folder: {
        path: PROSES_DIR,
        file_count: prosesFiles.length,
        total_size_mb: Math.round(prosesSize / 1024 / 1024 * 100) / 100,
        files: prosesFiles.map(file => {
          const filePath = path.join(PROSES_DIR, file);
          const stats = fs.statSync(filePath);
          return {
            name: file,
            size_kb: Math.round(stats.size / 1024),
            created: stats.birthtime,
            age_minutes: Math.round((Date.now() - stats.mtime) / (1000 * 60))
          };
        })
      },
      storage_folder: {
        path: BACKUP_DIR,
        file_count: storageFiles.length,
        total_size_mb: Math.round(storageSize / 1024 / 1024 * 100) / 100,
        meta_entries: meta.length,
        downloaded_files: meta.filter(m => m.type === 'downloaded').length,
        finalized_files: meta.filter(m => m.type === 'finalized').length,
        oldest_file: storageFiles.length > 0 ? (() => {
          const oldest = storageFiles.reduce((old, file) => {
            const filePath = path.join(BACKUP_DIR, file);
            const stats = fs.statSync(filePath);
            return stats.mtime < old.time ? { file, time: stats.mtime } : old;
          }, { file: null, time: Date.now() });
          const ageInDays = Math.round((Date.now() - oldest.time) / (1000 * 60 * 60 * 24));
          return {
            filename: oldest.file,
            age_days: ageInDays,
            created: new Date(oldest.time).toISOString()
          };
        })() : null
      },
      cleanup: {
        proses: {
          auto_cleanup_interval: '30 minutes',
          auto_cleanup_threshold: '60 minutes',
          description: 'Temporary files cleanup'
        },
        storage: {
          auto_cleanup_interval: '24 hours',
          auto_cleanup_threshold: '7 days (1 week)',
          description: 'Downloaded and finalized files retention'
        }
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Archive management endpoint - list archived downloads
app.get('/api/archive', (req, res) => {
  try {
    const { type = 'all', limit = 50 } = req.query;
    
    let filteredMeta = meta;
    if (type !== 'all') {
      filteredMeta = meta.filter(m => m.type === type);
    }
    
    // Sort by timestamp descending and limit results
    const sortedMeta = filteredMeta
      .sort((a, b) => new Date(b.downloaded_at || b.finalized_at || b.createdAt) - new Date(a.downloaded_at || a.finalized_at || a.createdAt))
      .slice(0, parseInt(limit));
    
    // Add file size info for each archived file
    const enrichedMeta = sortedMeta.map(item => {
      const filename = item.archived_filename || item.filename;
      if (filename) {
        const filePath = path.join(BACKUP_DIR, filename);
        if (fs.existsSync(filePath)) {
          const stats = fs.statSync(filePath);
          return {
            ...item,
            file_size_kb: Math.round(stats.size / 1024),
            file_exists: true
          };
        }
      }
      return { ...item, file_exists: false };
    });
    
    res.json({
      total_count: filteredMeta.length,
      showing: enrichedMeta.length,
      type_filter: type,
      items: enrichedMeta
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Archive cleanup endpoint - clean old downloaded files
app.post('/api/archive/cleanup', (req, res) => {
  try {
    const { days_old = 30, type = 'downloaded', dry_run = false } = req.body;
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days_old));
    
    const filesToClean = meta.filter(item => {
      if (item.type !== type) return false;
      const itemDate = new Date(item.downloaded_at || item.finalized_at || item.createdAt);
      return itemDate < cutoffDate;
    });
    
    let deletedCount = 0;
    let deletedSize = 0;
    
    if (!dry_run) {
      filesToClean.forEach(item => {
        const filename = item.archived_filename || item.filename;
        if (filename) {
          const filePath = path.join(BACKUP_DIR, filename);
          if (fs.existsSync(filePath)) {
            const stats = fs.statSync(filePath);
            deletedSize += stats.size;
            fs.unlinkSync(filePath);
            deletedCount++;
            console.log(`[archive-cleanup] Deleted: ${filename} (${Math.round(stats.size / 1024)}KB)`);
          }
        }
      });
      
      // Remove from meta
      const remainingMeta = meta.filter(item => !filesToClean.includes(item));
      meta.length = 0;
      meta.push(...remainingMeta);
      saveMeta();
    }
    
    res.json({
      dry_run,
      cutoff_date: cutoffDate.toISOString(),
      files_to_clean: filesToClean.length,
      deleted_count: deletedCount,
      deleted_size_mb: Math.round(deletedSize / 1024 / 1024 * 100) / 100,
      remaining_count: meta.filter(m => m.type === type).length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Statistics endpoint untuk aktivitas sharing dan download
app.get('/api/stats', (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
    
    // Filter aktivitas dalam periode tertentu
    const recentActivity = meta.filter(item => {
      const itemDate = new Date(item.shared_at || item.downloaded_at || item.finalized_at || item.createdAt);
      return itemDate >= cutoffDate;
    });
    
    // Statistik per tipe aktivitas
    const stats = {
      period_days: parseInt(days),
      period_start: cutoffDate.toISOString(),
      period_end: new Date().toISOString(),
      total_activities: recentActivity.length,
      activities: {
        downloads: recentActivity.filter(m => m.type === 'downloaded').length,
        text_shares: recentActivity.filter(m => m.type === 'shared_text').length,
        image_shares: recentActivity.filter(m => m.type === 'shared_image').length,
        finalizations: recentActivity.filter(m => m.type === 'finalized').length
      },
      platforms: {},
      daily_breakdown: {}
    };
    
    // Statistik per platform
    const shareActivities = recentActivity.filter(m => m.type?.startsWith('shared_'));
    shareActivities.forEach(activity => {
      if (activity.platform) {
        stats.platforms[activity.platform] = (stats.platforms[activity.platform] || 0) + 1;
      }
    });
    
    // Breakdown harian
    for (let i = parseInt(days) - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayActivities = recentActivity.filter(item => {
        const itemDate = new Date(item.shared_at || item.downloaded_at || item.finalized_at || item.createdAt);
        return itemDate.toISOString().split('T')[0] === dateStr;
      });
      
      stats.daily_breakdown[dateStr] = {
        total: dayActivities.length,
        downloads: dayActivities.filter(m => m.type === 'downloaded').length,
        shares: dayActivities.filter(m => m.type?.startsWith('shared_')).length,
        finalizations: dayActivities.filter(m => m.type === 'finalized').length
      };
    }
    
    // Top shared items
    const sharesBySource = {};
    shareActivities.forEach(activity => {
      if (activity.source_id) {
        sharesBySource[activity.source_id] = (sharesBySource[activity.source_id] || 0) + 1;
      }
    });
    
    stats.top_shared_items = Object.entries(sharesBySource)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([source_id, count]) => ({ source_id, share_count: count }));
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// simple health
app.get('/ping', (req, res) => res.json({ ok: true, timestamp: new Date().toISOString() }));

// Helper function to expand short URLs
async function expandShortUrl(url) {
  // If it's already a full Google Maps URL, return as is
  if (url.includes('google.com/maps') && !url.includes('maps.app.goo.gl')) {
    return url;
  }
  
  // If it's a short URL, expand it
  if (url.includes('maps.app.goo.gl') || url.includes('goo.gl')) {
    try {
      console.log(`[expand] Expanding short URL: ${url}`);
      const response = await fetch(url, { 
        method: 'HEAD',
        redirect: 'manual'
      });
      
      if (response.status === 301 || response.status === 302) {
        const expandedUrl = response.headers.get('location');
        console.log(`[expand] Expanded to: ${expandedUrl}`);
        return expandedUrl;
      }
    } catch (error) {
      console.error(`[expand] Failed to expand URL: ${error.message}`);
    }
  }
  
  return url; // Return original if expansion fails
}

// Debug: expose server-side diagnostics for Puppeteer and env
app.get('/debug/info', (req, res) => {
  try {
    const launch = getPuppeteerLaunchOptions();

    const candidates = [
      path.join('C:', 'Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join('C:', 'Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
      process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
      path.join('C:', 'Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join('C:', 'Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
    ].filter(Boolean);

    const candidateExists = candidates.map(p => ({ path: p, exists: fs.existsSync(p) }));

    const cacheDir = process.env.PUPPETEER_CACHE_DIR || null;
    let cacheStats = null;
    if (cacheDir) {
      try {
        const st = fs.existsSync(cacheDir) ? fs.statSync(cacheDir) : null;
        cacheStats = st ? { exists: true, isDir: st.isDirectory() } : { exists: false };
      } catch (_) {
        cacheStats = { exists: false };
      }
    }

    res.json({
      ok: true,
      time: new Date().toISOString(),
      node: process.version,
      pid: process.pid,
      cwd: process.cwd(),
      env: {
        PORT: process.env.PORT,
        PUPPETEER_EXECUTABLE_PATH: process.env.PUPPETEER_EXECUTABLE_PATH || null,
        PUPPETEER_CACHE_DIR: process.env.PUPPETEER_CACHE_DIR || null
      },
      puppeteer: {
        resolvedExecutablePath: launch.executablePath || null,
        headless: launch.headless,
        argsCount: Array.isArray(launch.args) ? launch.args.length : 0,
        candidates: candidateExists,
        cacheDir: cacheDir,
        cacheStats: cacheStats
      }
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Helper function untuk screenshot raw
async function takeRawScreenshot(url, outputPath) {
  const browser = await puppeteer.launch(getPuppeteerLaunchOptions());
  
  const page = await browser.newPage();
  
  // Set user agent to avoid being blocked
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

  console.log(`[screenshot] Navigating to: ${url}`);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  
  // Wait minimal time for Google Maps to load tiles and UI
  console.log(`[screenshot] Waiting for page to render...`);
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Try to wait for the map to be loaded
  try {
    await page.waitForSelector('[data-value="Satellite"], [data-value="Terrain"], .widget-scene-canvas, #mapDiv', { timeout: 3000 });
  } catch (e) {
    console.log('[screenshot] Map selector not found, proceeding anyway...');
  }

  // Take screenshot (viewport)
  console.log(`[screenshot] Taking raw screenshot...`);
  await page.screenshot({ path: outputPath, type: 'jpeg', quality: 90, fullPage: false });

  await browser.close();
  console.log(`[screenshot] Raw screenshot saved: ${outputPath}`);
}

// Helper function untuk resize ke 600x970 dan ambil center
async function resizeToPreview(inputPath, outputPath) {
  try {
    console.log(`[resize] Input: ${inputPath}`);
    console.log(`[resize] Output: ${outputPath}`);
    console.log(`[resize] Target dimensions: 600x970 (center crop)`);

    // Load original image
    const originalImage = await loadImage(inputPath);
    const origWidth = originalImage.width;
    const origHeight = originalImage.height;
    
    console.log(`[resize] Original dimensions: ${origWidth}x${origHeight}`);

    // Target dimensions
    const targetWidth = 600;
    const targetHeight = 970;

    // Calculate scale to fill (cover) the target area
    const scaleX = targetWidth / origWidth;
    const scaleY = targetHeight / origHeight;
    const scale = Math.max(scaleX, scaleY); // Use larger scale to fill completely

    // Calculate scaled dimensions
    const scaledWidth = origWidth * scale;
    const scaledHeight = origHeight * scale;

    // Calculate center crop position
    const offsetX = (scaledWidth - targetWidth) / 2;
    const offsetY = (scaledHeight - targetHeight) / 2;

    console.log(`[resize] Scale: ${scale.toFixed(3)}, Scaled: ${scaledWidth.toFixed(0)}x${scaledHeight.toFixed(0)}`);
    console.log(`[resize] Crop offset: X=${offsetX.toFixed(0)}, Y=${offsetY.toFixed(0)}`);

    // Create canvas with target dimensions
    const canvas = createCanvas(targetWidth, targetHeight);
    const ctx = canvas.getContext('2d');

    // Draw image scaled and centered (crop)
    ctx.drawImage(
      originalImage,
      -offsetX, -offsetY, // Position to center crop
      scaledWidth, scaledHeight // Scaled dimensions
    );

    // Save to file
    const out = fs.createWriteStream(outputPath);
    const stream = canvas.createJPEGStream({ quality: 90 });
    stream.pipe(out);
    
    await new Promise((resolve, reject) => {
      out.on('finish', resolve);
      out.on('error', reject);
    });

    console.log(`[resize] Preview created successfully (600x970 center crop): ${outputPath}`);

  } catch (error) {
    console.error(`[resize] Error creating preview: ${error.message}`);
    throw error;
  }
}// Helper function untuk menambah note box transparan
async function addNoteBox(inputPath, outputPath, noteText) {
  try {
    if (!noteText || noteText.trim() === '') {
      // Jika tidak ada catatan, copy file saja
      fs.copyFileSync(inputPath, outputPath);
      console.log(`[note] No note provided, copied to: ${outputPath}`);
      return;
    }
    
    console.log(`[note] Adding note box with text: "${noteText}"`);
    
    // Load gambar asli
    const originalImage = await loadImage(inputPath);
    
    // Buat canvas dengan dimensi 600x970
    const canvas = createCanvas(600, 970);
    const ctx = canvas.getContext('2d');
    
    // Gambar background image (resize dan center crop)
    const scaleX = 600 / originalImage.width;
    const scaleY = 970 / originalImage.height;
    const scale = Math.max(scaleX, scaleY); // Fill canvas completely
    
    const scaledWidth = originalImage.width * scale;
    const scaledHeight = originalImage.height * scale;
    
    const offsetX = (600 - scaledWidth) / 2;
    const offsetY = (970 - scaledHeight) / 2;
    
    // Gambar image sebagai background
    ctx.drawImage(originalImage, offsetX, offsetY, scaledWidth, scaledHeight);
    
    // Persiapan text wrapping terlebih dahulu untuk menghitung tinggi box
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial, sans-serif'; // Font size yang optimal untuk readability
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    const margin = 30; // Margin internal diperbesar untuk box dengan side margin
    const sideMargin = 15; // Side margin untuk floating effect
    const maxWidth = 600 - (sideMargin * 2) - (margin * 2); // 540px dengan margin
    const lineHeight = 22; // Line height yang optimal
    const maxLines = 10; // Maximum 10 baris
    
    // Word wrap untuk teks panjang dengan batasan maksimal baris
    const lines = wrapTextWithLimit(ctx, noteText, maxWidth, maxLines);
    
    // Hitung tinggi box dinamis berdasarkan jumlah baris
    const minBoxHeight = 60; // Minimum height untuk box kosong
    const paddingTop = 15;
    const paddingBottom = 15;
    const textHeight = lines.length * lineHeight;
    const noteBoxHeight = Math.max(minBoxHeight, textHeight + paddingTop + paddingBottom);

    // Posisi box dengan margin di bagian bawah (floating effect)
    const bottomMargin = 20; // Margin dari bawah gambar
    const noteBoxY = 970 - noteBoxHeight - bottomMargin;
    
    // Gunakan sideMargin yang sudah didefinisikan di atas
    const boxWidth = 600 - (sideMargin * 2);
    const boxX = sideMargin;
    
    // Border radius untuk sudut membulat
    const borderRadius = 12;

    // Background box dengan gradient untuk visual yang lebih menarik
    const gradient = ctx.createLinearGradient(boxX, noteBoxY, boxX, noteBoxY + noteBoxHeight);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.9)');
    gradient.addColorStop(1, 'rgba(20, 20, 20, 0.95)');
    ctx.fillStyle = gradient;
    
    // Draw rounded rectangle untuk background
    ctx.beginPath();
    ctx.roundRect(boxX, noteBoxY, boxWidth, noteBoxHeight, borderRadius);
    ctx.fill();
    
    // Shadow effect untuk kesan melayang
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.roundRect(boxX, noteBoxY, boxWidth, noteBoxHeight, borderRadius);
    ctx.fill();
    
    // Reset shadow untuk border
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Multiple border layers untuk depth effect
    // Outer border (white)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX + 2, noteBoxY + 2, boxWidth - 4, noteBoxHeight - 4, borderRadius - 1);
    ctx.stroke();

    // Inner border (subtle white)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX + 4, noteBoxY + 4, boxWidth - 8, noteBoxHeight - 8, borderRadius - 2);
    ctx.stroke();

    // Top accent line dengan rounded corners
    ctx.fillStyle = 'rgba(59, 130, 246, 0.6)'; // Blue accent
    ctx.beginPath();
    ctx.roundRect(boxX, noteBoxY, boxWidth, 3, [borderRadius, borderRadius, 0, 0]);
    ctx.fill();    // Teks note dengan styling yang optimal
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Text shadow untuk kontras maksimal
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    // Posisi starting Y untuk text centered
    const totalTextHeight = lines.length * lineHeight;
    const startY = noteBoxY + paddingTop + (lineHeight / 2);
    
    // Center X position sesuai dengan box yang baru
    const textCenterX = boxX + (boxWidth / 2);

    // Render setiap baris dengan spacing yang optimal
    lines.forEach((line, index) => {
      const yPos = startY + (index * lineHeight);
      ctx.fillText(line, textCenterX, yPos);
    });
    
    // Indikator sudah otomatis ditambahkan oleh wrapTextWithLimit jika text dipotong
    // Tidak perlu pengecekan tambahan karena fungsi sudah menangani truncation
    
    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    
    // Simpan canvas ke file
    const buffer = canvas.toBuffer('image/jpeg', { quality: 0.9 });
    fs.writeFileSync(outputPath, buffer);
    
    console.log(`[note] Note box successfully added: "${noteText}" to ${outputPath}`);
    
  } catch (error) {
    console.error(`[note] Error adding note box: ${error.message}`);
    // Fallback: copy file jika error
    fs.copyFileSync(inputPath, outputPath);
    throw error;
  }
}

// Helper function untuk word wrap
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    const width = ctx.measureText(currentLine + ' ' + word).width;
    if (width < maxWidth) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  lines.push(currentLine);
  
  return lines;
}

// Helper function untuk word wrap dengan batasan maksimal baris
function wrapTextWithLimit(ctx, text, maxWidth, maxLines) {
  if (!text || text.trim() === '') {
    return [];
  }
  
  const words = text.split(' ');
  const lines = [];
  let currentLine = words[0] || '';

  for (let i = 1; i < words.length && lines.length < maxLines - 1; i++) {
    const word = words[i];
    const testLine = currentLine + ' ' + word;
    const width = ctx.measureText(testLine).width;
    
    if (width < maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  
  // Tambahkan baris terakhir jika tidak melebihi batas
  if (currentLine && lines.length < maxLines) {
    // Jika masih ada kata yang belum diproses dan sudah mencapai batas baris
    if (lines.length === maxLines - 1) {
      const remainingWords = words.slice(words.indexOf(currentLine.split(' ')[0]));
      const remainingText = remainingWords.join(' ');
      
      // Coba masukkan sebanyak mungkin kata di baris terakhir
      let lastLine = remainingWords[0];
      for (let i = 1; i < remainingWords.length; i++) {
        const testLine = lastLine + ' ' + remainingWords[i];
        const width = ctx.measureText(testLine).width;
        if (width < maxWidth - 30) { // Sisakan space untuk "..."
          lastLine = testLine;
        } else {
          lastLine += '...';
          break;
        }
      }
      lines.push(lastLine);
    } else {
      lines.push(currentLine);
    }
  }
  
  return lines;
}

// POST /api/create - New endpoint sesuai spesifikasi
app.post('/api/create', async (req, res) => {
  const { maps_short_url, note } = req.body;
  
  if (!maps_short_url) return res.status(400).json({ error: 'Missing maps_short_url' });
  if (!/google\.com|maps\.app\.goo\.gl|maps\.google|goo\.gl\/maps|streetview/i.test(maps_short_url)) {
    return res.status(400).json({ error: 'URL must be Google Maps or Street View' });
  }

  // Validasi dan sanitasi note (limit mengikuti UI: 500 karakter)
  const noteText = note ? note.trim().substring(0, 500) : '';

  // Expand short URLs first
  let expandedUrl;
  try {
    expandedUrl = await expandShortUrl(maps_short_url);
  } catch (error) {
    console.error('[expand] URL expansion failed:', error);
    expandedUrl = maps_short_url;
  }

  const id = uuidv4();
  const rawFilename = `${id}_raw.jpg`;
  const previewFilename = `${id}_preview.jpg`;
  const withNoteFilename = `${id}_with_note.jpg`;
  
  const rawPath = path.join(PROSES_DIR, rawFilename);
  const previewPath = path.join(PROSES_DIR, previewFilename);
  const withNotePath = path.join(PROSES_DIR, withNoteFilename);

  try {
    console.log(`[create] Processing: ${expandedUrl}`);
    
    // Step 1: Ambil raw screenshot
    console.log(`[create] Step 1: Taking raw screenshot...`);
    await takeRawScreenshot(expandedUrl, rawPath);
    console.log(`[create] Step 1: Raw screenshot saved to ${rawPath}`);
    
    // Step 2: Resize ke 600x970 (preview)
    console.log(`[create] Step 2: Resizing to preview...`);
    await resizeToPreview(rawPath, previewPath);
    console.log(`[create] Step 2: Preview saved to ${previewPath}`);
    
    // Step 3: Tambah note box transparan
    console.log(`[create] Step 3: Adding note box...`);
    await addNoteBox(previewPath, withNotePath, noteText);
    console.log(`[create] Step 3: Final image saved to ${withNotePath}`);
    
    // Simpan metadata
    const metadata = {
      id,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 hari
      maps_url: maps_short_url,
      expanded_url: expandedUrl,
      note: noteText,
      point: null, // akan diisi saat user click
      raw_filename: rawFilename,
      preview_filename: previewFilename,
      with_note_filename: withNoteFilename,
      final_filename: null // akan diisi saat finalize
    };
    
    // Simpan metadata ke file JSON
    const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
    
    // Generate sharing message
    const shareMessage = generateShareMessage(maps_short_url, noteText);
    
    console.log(`[create] Success: ${id}`);
    res.json({ 
      id,
      preview_url: `/preview/${id}`,
      with_note_url: `/proses/${withNoteFilename}`
    });

  } catch (error) {
    console.error(`[create] Error:`, error);
    console.error(`[create] Error stack:`, error.stack);
    
    // Cleanup files jika ada error
    try {
      if (fs.existsSync(rawPath)) fs.unlinkSync(rawPath);
      if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);
      if (fs.existsSync(withNotePath)) fs.unlinkSync(withNotePath);
      const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
      if (fs.existsSync(metadataPath)) fs.unlinkSync(metadataPath);
    } catch (cleanupError) {
      console.error(`[create] Cleanup error:`, cleanupError);
    }
    
    const errorMessage = error.message || 'Unknown error occurred';
    res.status(500).json({ 
      error: `Failed to create hunt map: ${errorMessage}`,
      details: error.stack
    });
  }
});

// POST /api/screenshot - Legacy endpoint (tetap dipertahankan untuk compatibility)
app.post('/api/screenshot', async (req, res) => {
  const originalUrl = req.body.url;
  if (!originalUrl) return res.status(400).json({ error: 'Missing url' });
  if (!/google\.com|maps\.app\.goo\.gl|maps\.google|goo\.gl\/maps|streetview/i.test(originalUrl)) return res.status(400).json({ error: 'URL must be Google Maps or Street View' });

  // Expand short URLs first
  let url;
  try {
    url = await expandShortUrl(originalUrl);
  } catch (error) {
    console.error('[expand] URL expansion failed:', error);
    url = originalUrl; // Fall back to original URL
  }

  const id = uuidv4();
  const filename = `${id}.jpg`;
  const outPath = path.join(BACKUP_DIR, filename);

  try {
    console.log(`[screenshot] Processing: ${url}`);
    
    const browser = await puppeteer.launch(getPuppeteerLaunchOptions());
    const page = await browser.newPage();
    
    // Set user agent to avoid being blocked
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

    console.log(`[screenshot] Navigating to: ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait minimal time for Google Maps to load tiles and UI
    console.log(`[screenshot] Waiting for page to render...`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Try to wait for the map to be loaded
    try {
      await page.waitForSelector('[data-value="Satellite"], [data-value="Terrain"], .widget-scene-canvas, #mapDiv', { timeout: 3000 });
    } catch (e) {
      console.log('[screenshot] Map selector not found, proceeding anyway...');
    }

    // Take screenshot (viewport)
    console.log(`[screenshot] Taking screenshot...`);
    await page.screenshot({ path: outPath, type: 'jpeg', quality: 85, fullPage: false });    await browser.close();
    console.log(`[screenshot] Success: ${filename}`);

    const item = {
      id,
      filename,
      url: originalUrl, // Store original URL for reference
      expandedUrl: url, // Store expanded URL
      createdAt: new Date().toISOString(),
      locationLabel: null
    };
    meta.unshift(item); // newest first
    saveMeta();

    res.json({ success: true, id, file: `/storage/database/${filename}`, meta: item });
  } catch (err) {
    console.error('[screenshot] Error details:', err);
    return res.status(500).json({ 
      error: 'Screenshot failed', 
      detail: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

// POST /api/:id/point - Simpan posisi panah
app.post('/api/:id/point', (req, res) => {
  const { id } = req.params;
  const { x, y } = req.body;
  
  if (!id || typeof x !== 'number' || typeof y !== 'number') {
    return res.status(400).json({ error: 'Missing id or invalid point coordinates' });
  }
  
  // Validasi koordinat dalam range 600x970 (mengikuti ukuran canvas preview)
  if (x < 0 || x > 600 || y < 0 || y > 970) {
    return res.status(400).json({ error: 'Point coordinates out of bounds (600x970)' });
  }
  
  const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
  
  try {
    if (!fs.existsSync(metadataPath)) {
      return res.status(404).json({ error: 'Hunt map not found' });
    }
    
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    metadata.point = { x, y };
    
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
    
    console.log(`[point] Arrow point set for ${id}: (${x}, ${y})`);
    res.json({ success: true, point: { x, y } });
    
  } catch (error) {
    console.error('[point] Error:', error);
    res.status(500).json({ error: 'Failed to save arrow point' });
  }
});

// POST /api/:id/finalize - Render final JPG dengan panah
app.post('/api/:id/finalize', async (req, res) => {
  const { id } = req.params;
  const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
  
  try {
    if (!fs.existsSync(metadataPath)) {
      return res.status(404).json({ error: 'Hunt map not found' });
    }
    
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    
    if (!metadata.point) {
      return res.status(400).json({ error: 'Arrow point not set yet' });
    }
    
    // Generate final filename
    const finalFilename = `${id}.jpg`;
    const finalPath = path.join(BACKUP_DIR, finalFilename);
    
    // Render final composition (sementara copy from with_note)
    const withNotePath = path.join(PROSES_DIR, metadata.with_note_filename);
    await renderFinalComposition(withNotePath, finalPath, metadata.point, metadata.note);
    
    // Update metadata
    metadata.final_filename = finalFilename;
    metadata.finalized_at = new Date().toISOString();
    
    // Simpan metadata final ke storage
    const storageMetaPath = path.join(BACKUP_DIR, `${id}_meta.json`);
    fs.writeFileSync(storageMetaPath, JSON.stringify(metadata, null, 2));
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
    
    // Add to global meta
    const globalMetaItem = {
      id: metadata.id,
      filename: finalFilename,
      url: metadata.maps_url,
      note: metadata.note,
      point: metadata.point,
      type: 'finalized',
      createdAt: metadata.created_at,
      finalizedAt: metadata.finalized_at
    };
    meta.unshift(globalMetaItem);
    saveMeta();
    
    // Generate sharing message
    const shareMessage = generateShareMessage(metadata.maps_url, metadata.note);
    
    console.log(`[finalize] Hunt map finalized: ${finalFilename}`);
    
    res.json({
      success: true,
      image_url: `/storage/database/${finalFilename}`,
      share_ready: false,
      id: id,
      filename: finalFilename
    });

  } catch (error) {
    console.error('[finalize] Error:', error);
    res.status(500).json({ error: 'Failed to finalize hunt map' });
  }
});

// Helper function untuk render composition final dengan panah
async function renderFinalComposition(inputPath, outputPath, point, note) {
  // Sementara copy file - nanti akan implementasi dengan canvas untuk menambah panah
  fs.copyFileSync(inputPath, outputPath);
  console.log(`[render] Final composition with arrow at (${point.x}, ${point.y}): ${outputPath}`);
}

// Serve static proses files untuk preview
app.use('/proses', express.static(PROSES_DIR));

// GET /preview/:id - Halaman preview untuk editing
app.get('/preview/:id', (req, res) => {
  const { id } = req.params;
  const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
  
  if (!fs.existsSync(metadataPath)) {
    return res.status(404).send('Hunt map not found');
  }
  
  // Untuk sementara redirect ke main app dengan ID
  res.redirect(`/?preview=${id}`);
});

// POST /api/save-composition { imageBase64, sourceUrl, locationLabel }
app.post('/api/save-composition', (req, res) => {
  const { imageBase64, sourceUrl, locationLabel } = req.body;
  if (!imageBase64) return res.status(400).json({ error: 'Missing imageBase64' });
  
  const id = uuidv4();
  const filename = `${id}.jpg`;
  const filepath = path.join(BACKUP_DIR, filename);
  const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(base64Data, 'base64');
  
  try {
    fs.writeFileSync(filepath, buffer);
    console.log(`[save-composition] Saved: ${filename}`);
  } catch (err) {
    console.error('save-composition error', err);
    return res.status(500).json({ error: 'Failed to save file' });
  }

  const item = { 
    id, 
    filename, 
    sourceUrl: sourceUrl || null, 
    locationLabel: locationLabel || null, 
    createdAt: new Date().toISOString() 
  };
  meta.unshift(item);
  saveMeta();
  res.json({ success: true, file: `/storage/database/${filename}`, meta: item });
});

// GET /api/backups?q=...
app.get('/api/backups', (req, res) => {
  const q = (req.query.q || '').toLowerCase();

  // Filter out stale metadata entries whose files no longer exist
  const existing = (Array.isArray(meta) ? meta : []).filter(m => {
    if (!m || !m.filename) return false;
    try {
      return fs.existsSync(path.join(BACKUP_DIR, m.filename));
    } catch (_) {
      return false;
    }
  });

  const items = existing.filter(item => {
    if (!q) return true;
    return (item.locationLabel && item.locationLabel.toLowerCase().includes(q)) ||
           (item.sourceUrl && item.sourceUrl.toLowerCase().includes(q)) ||
           (item.url && item.url.toLowerCase().includes(q));
  });

  res.json({ items });
});

// POST /api/backups/clear - Hapus semua gambar backup dan metadata-nya
app.post('/api/backups/clear', (req, res) => {
  try {
    // Delete all image files (.jpg, .jpeg, .png) and any *_meta.json within BACKUP_DIR
    const files = fs.readdirSync(BACKUP_DIR);
    let deletedCount = 0;
    for (const file of files) {
      const lower = file.toLowerCase();
      const shouldDelete = lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('_meta.json');
      if (shouldDelete) {
        const p = path.join(BACKUP_DIR, file);
        try {
          fs.unlinkSync(p);
          deletedCount++;
        } catch (e) {
          console.warn(`[backups/clear] Failed to delete ${file}: ${e.message}`);
        }
      }
    }

    // Reset meta array and persist
    meta = [];
    let metaSaved = true;
    try {
      saveMeta();
    } catch (e) {
      metaSaved = false;
      console.warn('[backups/clear] Failed to write meta.json after reset:', e.message);
    }

    console.log(`[backups/clear] Deleted ${deletedCount} files. meta.json reset=${metaSaved}.`);
    return res.json({ success: true, deleted: deletedCount, metaReset: metaSaved, message: 'Semua gambar dan metadata telah dibersihkan.' });
  } catch (error) {
    console.error('[backups/clear] Error:', error);
    return res.status(500).json({ error: 'Gagal membersihkan galeri', detail: String(error && error.message || error) });
  }
});

// POST /api/backups/prune - Hapus entri metadata yang file gambarnya sudah tidak ada
app.post('/api/backups/prune', (req, res) => {
  try {
    const before = Array.isArray(meta) ? meta.length : 0;
    const keep = [];
    let removed = 0;

    if (Array.isArray(meta)) {
      for (const item of meta) {
        try {
          if (item && item.filename && fs.existsSync(path.join(BACKUP_DIR, item.filename))) {
            keep.push(item);
          } else {
            removed++;
          }
        } catch (_) {
          removed++;
        }
      }
    }

    meta = keep;
    let metaSaved = true;
    try { saveMeta(); } catch (e) { metaSaved = false; }

    console.log(`[backups/prune] Removed ${removed} stale entries. Saved=${metaSaved}.`);
    return res.json({ success: true, removed, kept: keep.length, saved: metaSaved });
  } catch (error) {
    console.error('[backups/prune] Error:', error);
    return res.status(500).json({ error: 'Gagal prune metadata', detail: String(error && error.message || error) });
  }
});

// POST /api/save-edited - Save edited image with arrows and notes
app.post('/api/save-edited', async (req, res) => {
  const { imageData, originalUrl, note } = req.body;
  
  if (!imageData) {
    return res.status(400).json({ error: 'Missing image data' });
  }

  const id = uuidv4();
  const filename = `edited-${id}.jpg`;
  const outPath = path.join(BACKUP_DIR, filename);

  try {
    // Remove data URL prefix and convert to buffer
    const base64Data = imageData.replace(/^data:image\/jpeg;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    
    // Write file
    fs.writeFileSync(outPath, buffer);
    console.log(`[save-edited] Saved: ${filename}`);

    const item = {
      id,
      filename,
      originalUrl: originalUrl || 'unknown',
      note: note || '',
      type: 'edited',
      createdAt: new Date().toISOString()
    };
    
    meta.unshift(item); // newest first
    saveMeta();

    // Generate sharing message dengan link ringkas
    const shareMessage = generateShareMessage(originalUrl, note);

    res.json({ 
      success: true, 
      filename,
      id,
      message: 'Gambar berhasil disimpan',
      shareMessage: shareMessage,
      whatsappUrl: generateWhatsAppUrl(shareMessage),
      instagramCaption: shareMessage
    });
  } catch (error) {
    console.error('[save-edited] Error:', error);
    res.status(500).json({ error: 'Gagal menyimpan gambar' });
  }
});

// Helper function untuk generate sharing message dengan format khusus WhatsApp & Instagram
function generateShareMessage(originalUrl, note) {
  const shortUrl = extractShortUrl(originalUrl);
  const messageLines = [
    '📍 Hunt Map - Location Point',
    `Link: ${shortUrl}`
  ];

  const trimmedNote = typeof note === 'string' ? note.trim() : '';
  if (trimmedNote) {
    const safeNote = trimmedNote.length > 400 ? `${trimmedNote.substring(0, 397)}...` : trimmedNote;
    messageLines.push(`Note: ${safeNote}`);
  }

  messageLines.push('#HuntMap');
  return messageLines.join('\n');
}

// Helper function untuk extract short URL dari URL kompleks
function extractShortUrl(complexUrl) {
  if (!complexUrl || typeof complexUrl !== 'string') {
    return 'https://maps.google.com';
  }
  
  // Jika sudah short URL, kembalikan apa adanya
  if (complexUrl.includes('maps.app.goo.gl') || 
      complexUrl.includes('goo.gl/maps') ||
      complexUrl.length < 50) {
    return complexUrl;
  }
  
  // Untuk URL kompleks, coba ekstrak koordinat dan buat URL sederhana
  try {
    // Pattern untuk ekstrak koordinat dari Google Maps URL
    const coordPattern = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
    const match = complexUrl.match(coordPattern);
    
    if (match) {
      const lat = match[1];
      const lng = match[2];
      return `https://maps.google.com/?q=${lat},${lng}`;
    }
  } catch (error) {
    console.log('[share] Could not extract coordinates, using fallback');
  }
  
  // Fallback: return original URL (akan dipendekkan oleh user)
  return complexUrl;
}

// Helper function untuk generate WhatsApp URL
function generateWhatsAppUrl(message) {
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/?text=${encodedMessage}`;
}

// Helper function untuk generate Telegram URL
function generateTelegramUrl(message) {
  const encodedMessage = encodeURIComponent(message);
  return `https://t.me/share/url?url=${encodedMessage}`;
}

// Helper function untuk generate Facebook URL
function generateFacebookUrl(message) {
  // Facebook requires quote parameter for text sharing
  const encodedMessage = encodeURIComponent(message);
  return `https://www.facebook.com/sharer/sharer.php?quote=${encodedMessage}&u=https://www.facebook.com`;
}

// Helper function untuk generate Twitter/X URL
function generateTwitterUrl(message) {
  const encodedMessage = encodeURIComponent(message);
  // Twitter now redirects to X.com but twitter.com intent still works
  return `https://twitter.com/intent/tweet?text=${encodedMessage}`;
}

// GET /api/:id/share - Generate direct sharing URLs (TEXT ONLY)
app.get('/api/:id/share', (req, res) => {
  const { id } = req.params;
  const { platform, type } = req.query; // platform: whatsapp, telegram, etc | type: text, image

  try {
    // Check if this is an edited file
    const isEditedFile = id.startsWith('edited-') || fs.existsSync(path.join(BACKUP_DIR, `edited-${id}.jpg`));
    
    let metadata = null;
    let shareMessage = '';
    
    if (isEditedFile) {
      // For edited files, try to load from meta.json in BACKUP_DIR
      const metaArray = loadMeta();
      const editedId = id.startsWith('edited-') ? id : `edited-${id}`;
      const editedMeta = metaArray.find(m => m.filename === `${editedId}.jpg` || m.id === id);
      
      if (editedMeta) {
        shareMessage = generateShareMessage(editedMeta.originalUrl || '', editedMeta.note || '');
      } else {
        // Fallback: generate generic message
        shareMessage = '📍 Hunt Map - Location Point\nView complete map in image';
      }
      
      console.log(`[share] Edited file share request: ${id}`);
    } else {
      // For hunt map files, use metadata from proses
      const metadataPath = path.join(PROSES_DIR, `${id}_meta.json`);
      
      if (!fs.existsSync(metadataPath)) {
        return res.status(404).json({ error: 'Hunt map not found' });
      }

      metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
      shareMessage = generateShareMessage(metadata.maps_url, metadata.note);
    }

    // Category 1: TEXT SHARING (Auto-fill keyboard with short link)
    if (type === 'text' || !type) {
      // Track text sharing activity
      try {
        const shareTrackingMeta = {
          id: `share_${Date.now()}`,
          source_id: id,
          type: 'shared_text',
          platform: platform,
          shared_at: new Date().toISOString(),
          content_type: 'text',
          message: shareMessage
        };
        
        meta.push(shareTrackingMeta);
        saveMeta();
        console.log(`[share-track] Text shared to ${platform}: ${id}`);
      } catch (trackError) {
        console.error(`[share-track] Failed to track text sharing: ${trackError.message}`);
      }
      
      if (platform === 'whatsapp') {
        // Redirect langsung ke WhatsApp dengan pesan TEXT terisi
        const whatsappUrl = generateWhatsAppUrl(shareMessage);
        return res.redirect(whatsappUrl);
      }
      
      if (platform === 'telegram') {
        // Redirect langsung ke Telegram dengan pesan TEXT terisi
        const telegramUrl = generateTelegramUrl(shareMessage);
        return res.redirect(telegramUrl);
      }
      
      if (platform === 'facebook') {
        // Redirect ke Facebook dengan TEXT terisi
        const facebookUrl = generateFacebookUrl(shareMessage);
        return res.redirect(facebookUrl);
      }
      
      if (platform === 'twitter') {
        // Redirect ke Twitter dengan TEXT terisi
        const twitterUrl = generateTwitterUrl(shareMessage);
        return res.redirect(twitterUrl);
      }
    }
    
    // Category 2: IMAGE SHARING (Share JPG image)
    if (type === 'image') {
      // Redirect to specific image sharing endpoint
      return res.redirect(`/api/${id}/share-image?platform=${platform}`);
    }
    
    // Return all sharing options (BOTH categories)
    res.json({
      id: id,
      shareMessage: shareMessage,
      categories: {
        text: {
          description: "Share TEXT with short Google Maps link (auto-fill keyboard)",
          platforms: {
            whatsapp: {
              url: generateWhatsAppUrl(shareMessage),
              directLink: `/api/${id}/share?platform=whatsapp&type=text`,
              action: "Open WhatsApp - Keyboard auto-filled"
            },
            telegram: {
              url: generateTelegramUrl(shareMessage),
              directLink: `/api/${id}/share?platform=telegram&type=text`,
              action: "Open Telegram - Keyboard auto-filled"
            },
            facebook: {
              url: generateFacebookUrl(shareMessage),
              directLink: `/api/${id}/share?platform=facebook&type=text`,
              action: "Open Facebook - Status auto-filled"
            },
            twitter: {
              url: generateTwitterUrl(shareMessage),
              directLink: `/api/${id}/share?platform=twitter&type=text`,
              action: "Open Twitter - Tweet auto-filled"
            },
            instagram: {
              caption: shareMessage,
              action: "Copy caption for Instagram Story/Post"
            }
          }
        },
        image: {
          description: "Share JPG IMAGE of hunt map",
          platforms: {
            whatsapp: {
              directLink: `/api/${id}/share?platform=whatsapp&type=image`,
              action: "Share JPG image to WhatsApp"
            },
            telegram: {
              directLink: `/api/${id}/share?platform=telegram&type=image`,
              action: "Share JPG image to Telegram"
            },
            instagram: {
              directLink: `/api/${id}/share?platform=instagram&type=image`,
              action: "Share JPG image to Instagram"
            },
            facebook: {
              directLink: `/api/${id}/share?platform=facebook&type=image`,
              action: "Share JPG image to Facebook"
            }
          }
        }
      }
    });
    
  } catch (error) {
    console.error('[share] Error:', error);
    res.status(500).json({ error: 'Failed to generate sharing options' });
  }
});

// GET /api/:id/share-image - Share IMAGE JPG to platforms
app.get('/api/:id/share-image', async (req, res) => {
  const { id } = req.params;
  const { platform } = req.query;

  try {
    // Check if this is an edited file
    const isEditedFile = id.startsWith('edited-') || fs.existsSync(path.join(BACKUP_DIR, `edited-${id}.jpg`));
    
    let candidateFiles = [];
    let shareMessage = '';
    
    if (isEditedFile) {
      // For edited files, look directly in BACKUP_DIR
      const editedFilename = id.startsWith('edited-') ? `${id}.jpg` : `edited-${id}.jpg`;
      const editedPath = path.join(BACKUP_DIR, editedFilename);
      
      if (fs.existsSync(editedPath)) {
        candidateFiles.push({
          path: editedPath,
          filename: editedFilename
        });
      }
      
      // Try to get share message from meta
      const metaArray = loadMeta();
      const editedMeta = metaArray.find(m => m.filename === editedFilename || m.id === id);
      shareMessage = editedMeta 
        ? generateShareMessage(editedMeta.originalUrl || '', editedMeta.note || '')
        : '📍 Hunt Map - Titik Lokasi';
      
      console.log(`[share-image] Edited file: ${editedFilename}`);
    } else {
      // For hunt map files, use metadata
      const metadata = loadHuntMeta(id);
      if (!metadata) {
        return res.status(404).json({ error: 'Hunt map not found (metadata missing)' });
      }

      shareMessage = generateShareMessage(metadata.maps_url, metadata.note);

      // Tentukan gambar yang akan dibagikan
      if (metadata.final_filename) {
        candidateFiles.push({
          path: path.join(BACKUP_DIR, metadata.final_filename),
          filename: metadata.final_filename
        });
      }
      // Support inferred direct final JPG
      const directFinalPath = path.join(BACKUP_DIR, `${id}.jpg`);
      if (!metadata.final_filename && fs.existsSync(directFinalPath)) {
        candidateFiles.push({ path: directFinalPath, filename: `${id}.jpg` });
      }
      if (metadata.with_note_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.with_note_filename),
          filename: metadata.with_note_filename
        });
      }
      if (metadata.preview_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.preview_filename),
          filename: metadata.preview_filename
        });
      }
      if (metadata.raw_filename) {
        candidateFiles.push({
          path: path.join(PROSES_DIR, metadata.raw_filename),
          filename: metadata.raw_filename
        });
      }
    } // ✅ CLOSING BRACE UNTUK ELSE BLOCK

    const selectedSource = candidateFiles.find(file => file.path && fs.existsSync(file.path));
    if (!selectedSource) {
      return res.status(404).json({ error: 'No image available for sharing' });
    }

    // shareMessage sudah di-set di atas, tidak perlu generate lagi
    // REMOVE DUPLICATE: const shareMessage = generateShareMessage(metadata.maps_url, metadata.note);

    let compressed;
    try {
      compressed = await ensureUnder1MB(selectedSource.path);
    } catch (compressionError) {
      if (compressionError.code === 'SIZE_LIMIT_EXCEEDED') {
        return res.status(413).json({
          error: 'Unable to prepare share image under 1 MB. Silakan kurangi detail gambar atau catatan lalu coba lagi.',
          details: compressionError.info
        });
      }
      throw compressionError;
    }

    const timestamp = Date.now();
    const platformTag = platform ? platform.toLowerCase() : 'direct';
    const archivedFilename = `share_${platformTag}_${id}_${timestamp}.jpg`;
    const archivePath = path.join(BACKUP_DIR, archivedFilename);
    fs.writeFileSync(archivePath, compressed.buffer);

    const publicImageUrl = `/storage/database/${archivedFilename}`;
    const fullImageUrl = `${req.protocol}://${req.get('host')}${publicImageUrl}`;

    try {
      const shareTrackingMeta = {
        id: `share_${timestamp}`,
        source_id: id,
        type: 'shared_image',
        platform: platformTag,
        shared_at: new Date().toISOString(),
        content_type: 'image',
        original_filename: selectedSource.filename,
        archived_filename: archivedFilename,
        message: shareMessage,
        image_url: fullImageUrl,
        file_size_kb: Math.round(compressed.buffer.length / 1024),
        width: compressed.info?.width,
        height: compressed.info?.height,
        quality: compressed.info?.quality
      };
      
      meta.push(shareTrackingMeta);
      saveMeta();
      console.log(`[share-track] Image shared to ${platformTag}: ${id} -> ${archivedFilename} (${shareTrackingMeta.file_size_kb}KB, quality=${shareTrackingMeta.quality})`);
    } catch (trackError) {
      console.error(`[share-track] Failed to track image sharing: ${trackError.message}`);
    }
    
    // Kategori 2: IMAGE SHARING 
    if (platform === 'whatsapp') {
      // WhatsApp Web Image Sharing
      const whatsappImageUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage + '\n\nImage: ' + fullImageUrl)}`;
      return res.redirect(whatsappImageUrl);
    }
    
    if (platform === 'telegram') {
      // Telegram Image Sharing
      const telegramImageUrl = `https://t.me/share/url?url=${encodeURIComponent(fullImageUrl)}&text=${encodeURIComponent(shareMessage)}`;
      return res.redirect(telegramImageUrl);
    }
    
    if (platform === 'facebook') {
      // Facebook Image Sharing
      const facebookImageUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fullImageUrl)}&quote=${encodeURIComponent(shareMessage)}`;
      return res.redirect(facebookImageUrl);
    }
    
    if (platform === 'twitter') {
      // Twitter Image Sharing
      const twitterImageUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage)}&url=${encodeURIComponent(fullImageUrl)}`;
      return res.redirect(twitterImageUrl);
    }

    if (platform === 'instagram') {
      return res.json({
        id,
        imageUrl: fullImageUrl,
        caption: shareMessage,
        archived_filename: archivedFilename,
        instructions: [
          '1. Unduh gambar dari link di atas (≤1 MB).',
          '2. Buka Instagram dan pilih upload foto.',
          '3. Tempel caption yang sudah disiapkan.'
        ]
      });
    }
    
    // Default: Return image info
    res.json({
      id: id,
      imageUrl: fullImageUrl,
      caption: shareMessage,
      archived_filename: archivedFilename,
      message: "Use the imageUrl to share the JPG image manually"
    });
    
  } catch (error) {
    console.error('[share-image] Error:', error);
    res.status(500).json({ error: 'Failed to share image' });
  }
});

// Test endpoint untuk sharing message (BOTH categories)
app.get('/test/share', (req, res) => {
  const testUrl = "https://maps.app.goo.gl/9FobrKPesReLgd4w5";
  const testNote = "Under POT beside stairs pressed by stone.";
  const shareMessage = generateShareMessage(testUrl, testNote);

  res.json({
    originalUrl: testUrl,
    note: testNote,
    shareMessage: shareMessage,

    // 2 SHARING CATEGORIES
    categories: {
      // Category 1: TEXT SHARING
      text: {
        description: "🔤 SHARE TEXT (Auto-fill keyboard with Google Maps link)",
        platforms: {
          whatsapp: {
            url: generateWhatsAppUrl(shareMessage),
            directLink: "/test/share/text/whatsapp",
            action: "Open WhatsApp - keyboard auto-filled"
          },
          telegram: {
            url: generateTelegramUrl(shareMessage),
            directLink: "/test/share/text/telegram",
            action: "Open Telegram - keyboard auto-filled"
          },
          facebook: {
            url: generateFacebookUrl(shareMessage),
            directLink: "/test/share/text/facebook",
            action: "Open Facebook - status auto-filled"
          },
          twitter: {
            url: generateTwitterUrl(shareMessage),
            directLink: "/test/share/text/twitter",
            action: "Open Twitter - tweet auto-filled"
          },
          instagram: {
            caption: shareMessage,
            action: "Copy caption for Instagram"
          }
        }
      },

      // Category 2: IMAGE SHARING
      image: {
        description: "🖼️ SHARE JPG IMAGE of hunt map",
        platforms: {
          whatsapp: {
            directLink: "/test/share/image/whatsapp",
            action: "Share JPG image to WhatsApp"
          },
          telegram: {
            directLink: "/test/share/image/telegram",
            action: "Share JPG image to Telegram"
          },
          facebook: {
            directLink: "/test/share/image/facebook",
            action: "Share JPG image to Facebook"
          },
          instagram: {
            directLink: "/test/share/image/instagram",
            action: "Share JPG image to Instagram"
          }
        },
        sampleImageUrl: "/proses/sample.jpg"
      }
    }
  });
});// Test TEXT sharing links
app.get('/test/share/text/:platform', (req, res) => {
  const { platform } = req.params;
  const testUrl = "https://maps.app.goo.gl/9FobrKPesReLgd4w5";
  const testNote = "Under POT beside stairs pressed by stone.";
  const shareMessage = generateShareMessage(testUrl, testNote);
  
  switch(platform) {
    case 'whatsapp':
      return res.redirect(generateWhatsAppUrl(shareMessage));
    case 'telegram':
      return res.redirect(generateTelegramUrl(shareMessage));
    case 'facebook':
      return res.redirect(generateFacebookUrl(shareMessage));
    case 'twitter':
      return res.redirect(generateTwitterUrl(shareMessage));
    default:
      return res.status(400).json({ error: 'Unsupported platform for text sharing' });
  }
});

// Test IMAGE sharing links
app.get('/test/share/image/:platform', (req, res) => {
  const { platform } = req.params;
  const testUrl = "https://maps.app.goo.gl/9FobrKPesReLgd4w5";
  const testNote = "Dibawah POT samping tangga di tindis batu.";
  const shareMessage = generateShareMessage(testUrl, testNote);
  const sampleImageUrl = `${req.protocol}://${req.get('host')}/proses/sample.jpg`;
  
  switch(platform) {
    case 'whatsapp':
      const whatsappImageUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage + '\n\nImage: ' + sampleImageUrl)}`;
      return res.redirect(whatsappImageUrl);
    case 'telegram':
      const telegramImageUrl = `https://t.me/share/url?url=${encodeURIComponent(sampleImageUrl)}&text=${encodeURIComponent(shareMessage)}`;
      return res.redirect(telegramImageUrl);
    case 'facebook':
      const facebookImageUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(sampleImageUrl)}&quote=${encodeURIComponent(shareMessage)}`;
      return res.redirect(facebookImageUrl);
    case 'instagram':
      return res.json({
        message: "Instagram requires manual image upload", 
        imageUrl: sampleImageUrl,
        caption: shareMessage,
        instructions: "1. Save image dari URL, 2. Upload ke Instagram, 3. Paste caption"
      });
    default:
      return res.status(400).json({ error: 'Unsupported platform for image sharing' });
  }
});

// POST /api/upload-share - Upload image for sharing with public URL
app.post('/api/upload-share', async (req, res) => {
  try {
    const { image, note, mapsUrl } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'Image data required' });
    }
    
    // Generate unique ID untuk sharing
    const shareId = uuidv4();
    const filename = `share_${shareId}.jpg`;
    const filePath = path.join(BACKUP_DIR, filename);
    
    // Convert base64 to image file
    const base64Data = image.replace(/^data:image\/[a-z]+;base64,/, '');
    fs.writeFileSync(filePath, base64Data, 'base64');
    
    // Create share metadata
    const shareData = {
      id: shareId,
      filename: filename,
      note: note || '',
      mapsUrl: mapsUrl || '',
      type: 'share',
      createdAt: new Date().toISOString(),
      imageUrl: `/storage/database/${filename}`
    };
    
    // Add to meta
    meta.push(shareData);
    saveMeta();
    
    // Generate sharing message
    const shareMessage = generateShareMessage(mapsUrl, note);
    
    // Return sharing data
    res.json({
      success: true,
      shareId: shareId,
      imageUrl: `${req.protocol}://${req.get('host')}${shareData.imageUrl}`,
      shareMessage: shareMessage,
      platforms: {
        text: {
          whatsapp: generateWhatsAppUrl(shareMessage),
          telegram: generateTelegramUrl(shareMessage),
          facebook: generateFacebookUrl(shareMessage),
          twitter: generateTwitterUrl(shareMessage)
        },
        image: {
          whatsapp: generateWhatsAppUrl(shareMessage),
          telegram: generateTelegramUrl(shareMessage),
          facebook: generateFacebookUrl(shareMessage),
          instagram: {
            imageUrl: `${req.protocol}://${req.get('host')}${shareData.imageUrl}`,
            caption: shareMessage,
            instructions: "1. Simpan gambar dari URL, 2. Upload ke Instagram, 3. Paste caption"
          }
        }
      }
    });
    
  } catch (error) {
    console.error('[upload-share] Error:', error);
    res.status(500).json({ error: 'Failed to upload and prepare sharing' });
  }
});

// GET /api/gallery - Get all saved images for developer gallery
app.get('/api/gallery', (req, res) => {
  try {
    // Sort by creation date, newest first
    const galleryItems = meta.map(item => ({
      id: item.id,
      filename: item.filename,
      url: item.originalUrl || item.url,
      note: item.note || '',
      type: item.type || 'screenshot',
      createdAt: item.createdAt,
      imageUrl: `/storage/database/${item.filename}`
    })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ 
      success: true,
      count: galleryItems.length, 
      items: galleryItems 
    });
  } catch (error) {
    console.error('[gallery] Error:', error);
    res.status(500).json({ error: 'Gagal mengambil data gallery' });
  }
});

// GET /gallery-admin - Developer-only gallery page
app.get('/gallery-admin', (req, res) => {
  const galleryHtml = `
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hunt Map Gallery - Admin</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; background: #f5f5f5; padding: 20px; }
        .header { text-align: center; margin-bottom: 30px; }
        .stats { background: white; padding: 15px; border-radius: 8px; margin-bottom: 20px; text-align: center; }
        .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
        .item { background: white; border-radius: 8px; padding: 15px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        .item img { width: 100%; height: 200px; object-fit: cover; border-radius: 4px; margin-bottom: 10px; }
        .item-info { font-size: 0.9em; color: #666; }
        .item-type { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 0.8em; margin-bottom: 8px; }
        .type-screenshot { background: #e3f2fd; color: #1976d2; }
        .type-edited { background: #fff3e0; color: #f57c00; }
        .note { background: #f9f9f9; padding: 8px; border-radius: 4px; margin-top: 8px; font-style: italic; }
        .loading { text-align: center; padding: 50px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🖼️ Hunt Map Gallery</h1>
        <p>Developer Admin Panel</p>
    </div>
    
    <div class="stats" id="stats">
        <strong>Loading...</strong>
    </div>
    
    <div class="gallery" id="gallery">
        <div class="loading">Memuat gallery...</div>
    </div>

    <script>
        async function loadGallery() {
            try {
                const response = await fetch('/api/gallery');
                const data = await response.json();
                
                document.getElementById('stats').innerHTML = 
                    \`<strong>\${data.count} gambar tersimpan</strong> - 
                    Screenshot: \${data.items.filter(i => i.type === 'screenshot' || !i.type).length} | 
                    Edited: \${data.items.filter(i => i.type === 'edited').length}\`;

                const gallery = document.getElementById('gallery');
                
                if (data.items.length === 0) {
                    gallery.innerHTML = '<div class="loading">Belum ada gambar tersimpan</div>';
                    return;
                }

                gallery.innerHTML = data.items.map(item => \`
                    <div class="item">
                        <span class="item-type type-\${item.type || 'screenshot'}">\${item.type === 'edited' ? 'Edited' : 'Screenshot'}</span>
                        <img src="\${item.imageUrl}" alt="Hunt Map" loading="lazy">
                        <div class="item-info">
                            <strong>ID:</strong> \${item.id}<br>
                            <strong>Dibuat:</strong> \${new Date(item.createdAt).toLocaleString('id-ID')}<br>
                            <strong>URL:</strong> <a href="\${item.url}" target="_blank">\${item.url.substring(0, 50)}...</a>
                        </div>
                        \${item.note ? \`<div class="note">📝 \${item.note}</div>\` : ''}
                    </div>
                \`).join('');
            } catch (error) {
                document.getElementById('gallery').innerHTML = '<div class="loading">Error loading gallery</div>';
                console.error('Gallery load error:', error);
            }
        }

        loadGallery();
        
        // Auto refresh every 30 seconds
        setInterval(loadGallery, 30000);
    </script>
</body>
</html>`;
  
  res.send(galleryHtml);
});

// cleanup job: run daily at 03:00 -> remove files older than 7 days
cron.schedule('0 3 * * *', () => {
  try {
    console.log('[cron] Running cleanup job...');
    const now = Date.now();
    const weekMs = 7 * 24 * 60 * 60 * 1000;
    const keep = [];
    let deletedCount = 0;
    
    for (const item of meta) {
      const created = new Date(item.createdAt).getTime();
      if ((now - created) > weekMs) {
        const p = path.join(BACKUP_DIR, item.filename);
        if (fs.existsSync(p)) {
          try { 
            fs.unlinkSync(p); 
            console.log(`[cron] Deleted: ${item.filename}`);
            deletedCount++;
          } catch(e) { 
            console.error(`[cron] Failed to delete ${item.filename}:`, e); 
          }
        }
      } else {
        keep.push(item);
      }
    }
    meta = keep;
    saveMeta();
    console.log(`[cron] Cleanup completed. Deleted ${deletedCount} files, kept ${keep.length} files.`);
  } catch (e) { 
    console.error('[cron] Cleanup error:', e); 
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Hunt Map App server started: http://localhost:${PORT}`);
  console.log(`📁 Backup storage: ${BACKUP_DIR}`);
  console.log(`� Process folder: ${PROSES_DIR}`);
  console.log(`🗑️  Auto cleanup: Every 30 minutes (files older than 60 minutes)`);
  console.log(`� Storage access: /storage/database/ (all finalized files saved here)`);
  console.log(`🖼️  Gallery access: http://localhost:${PORT}/galery`);
});
