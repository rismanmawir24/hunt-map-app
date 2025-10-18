// app.js - Hunt Map App Main Application
class HuntMapGenerator {
    constructor() {
        this.currentHuntMapId = null;
        this.currentMapsUrl = null;
        this.editedImageId = null; // ID for image that has been edited with arrows
        this.shareData = null;
        this.sharePanelOpen = false;
        this.shareFetching = false;
        this.downloadFab = null;
        this.shareFab = null;
        this.sharePanel = null;
        this.shareMessageField = null;
        this.copyShareMessageBtn = null;
        this.closeSharePanelBtn = null;
        this.shareButtons = [];
        this.init();
    }

    // Try opening the device Share picker first; fallback to our panel
    async handleShareClick() {
        if (!this.currentHuntMapId) {
            this.showToast('Create a hunt map first before sharing.', 'info');
            return;
        }

        // Try Web Share API with FILE (image only, no links)
        try {
            const canvas = document.getElementById('editCanvas');
            if (canvas && navigator.share && window.File) {
                // Synchronous conversion to keep user gesture
                const dataUrl = this.getComposedDataUrl(0.92) || canvas.toDataURL('image/jpeg', 0.92);
                const blob = this.dataURLToBlob(dataUrl);
                const file = new File([blob], 'hunt-map.jpg', { type: 'image/jpeg', lastModified: Date.now() });

                // Optional caption: note only (no links)
                const noteText = (document.getElementById('note')?.value || '').trim();
                const payload = noteText ? { files: [file], title: 'Hunt Map', text: noteText } : { files: [file], title: 'Hunt Map' };

                if (!navigator.canShare || navigator.canShare(payload)) {
                    await navigator.share(payload);
                    this.showToast('Opened device Share menu.', 'success');
                    this.updatePreviewStatus('Opened via device Share menu.');
                    return;
                }
            }
        } catch (err) {
            if (!err || err.name !== 'AbortError') {
                console.warn('System share failed:', err);
            }
            if (err && err.name === 'AbortError') return;
        }

        // Fallback: open panel (image-only)
        this.toggleSharePanel(true);
    }

    dataURLToBlob(dataUrl) {
        const parts = dataUrl.split(',');
        const mime = parts[0].match(/:(.*?);/)[1];
        const binary = atob(parts[1]);
        const len = binary.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: mime });
    }

    // Compose current canvas with note text burned into the image (non-destructive)
    getComposedDataUrl(quality = 0.92) {
        try {
            const canvas = document.getElementById('editCanvas');
            if (!canvas || !canvas.width || !canvas.height) return null;

            const noteText = (document.getElementById('note')?.value || '').trim();

            // If no note, return the original canvas as-is
            if (!noteText) {
                return canvas.toDataURL('image/jpeg', quality);
            }

            // Create a copy to avoid mutating the visible canvas (prevent duplicate overlays)
            const temp = document.createElement('canvas');
            temp.width = canvas.width;
            temp.height = canvas.height;
            const ctx = temp.getContext('2d');

            // Draw current canvas contents (screenshot + arrows)
            ctx.drawImage(canvas, 0, 0);

            // Prepare styles
            const fontSize = Math.max(14, Math.min(36, Math.round(temp.width / 28)));
            ctx.font = `${fontSize}px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif`;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';

            const paddingX = Math.max(16, Math.round(temp.width * 0.04));
            const paddingY = Math.max(12, Math.round(fontSize * 0.8));
            const lineHeight = Math.round(fontSize * 1.35);
            const maxWidth = Math.round(temp.width * 0.92) - paddingX * 2;

            // Word wrap
            const words = noteText.split(/\s+/);
            const lines = [];
            let line = '';
            words.forEach((w) => {
                const test = line ? line + ' ' + w : w;
                if (ctx.measureText(test).width <= maxWidth) {
                    line = test;
                } else {
                    if (line) lines.push(line);
                    // If a single word is longer than maxWidth, hard-slice it
                    if (ctx.measureText(w).width > maxWidth) {
                        let slice = '';
                        for (const ch of w) {
                            const t = slice + ch;
                            if (ctx.measureText(t).width <= maxWidth) slice = t; else {
                                if (slice) lines.push(slice);
                                slice = ch;
                            }
                        }
                        line = slice;
                    } else {
                        line = w;
                    }
                }
            });
            if (line) lines.push(line);

            const blockHeight = paddingY + lines.length * lineHeight + Math.round(paddingY * 0.6);
            const blockY = temp.height - blockHeight;
            const blockX = 0;
            const blockW = temp.width;

            // Draw background with slight rounding and shadow for readability
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = Math.max(4, Math.round(fontSize * 0.4));
            ctx.shadowOffsetY = Math.round(fontSize * 0.15);

            const r = Math.min(16, Math.round(fontSize * 0.6));
            // Rounded rect path
            ctx.beginPath();
            ctx.moveTo(blockX + r, blockY);
            ctx.lineTo(blockX + blockW - r, blockY);
            ctx.quadraticCurveTo(blockX + blockW, blockY, blockX + blockW, blockY + r);
            ctx.lineTo(blockX + blockW, blockY + blockHeight - r);
            ctx.quadraticCurveTo(blockX + blockW, blockY + blockHeight, blockX + blockW - r, blockY + blockHeight);
            ctx.lineTo(blockX + r, blockY + blockHeight);
            ctx.quadraticCurveTo(blockX, blockY + blockHeight, blockX, blockY + blockHeight - r);
            ctx.lineTo(blockX, blockY + r);
            ctx.quadraticCurveTo(blockX, blockY, blockX + r, blockY);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Draw text lines
            ctx.save();
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = 'rgba(0,0,0,0.25)';
            ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.25));

            let y = blockY + paddingY + lineHeight; // start slightly below top of block
            const x = paddingX;
            for (const ln of lines) {
                ctx.fillText(ln, x, y, maxWidth);
                y += lineHeight;
            }
            ctx.restore();

            return temp.toDataURL('image/jpeg', quality);
        } catch (e) {
            console.warn('compose-with-note failed, fallback to raw canvas', e);
            const canvas = document.getElementById('editCanvas');
            return canvas ? canvas.toDataURL('image/jpeg', quality) : null;
        }
    }

    // Return current share link (prefer stored url after create, otherwise read input if valid)
    getShareLink() {
        if (this.currentMapsUrl && this.isValidMapsUrl(this.currentMapsUrl)) {
            return this.currentMapsUrl;
        }
        const el = document.getElementById('mapsUrl');
        const val = el?.value?.trim() || '';
        return this.isValidMapsUrl(val) ? val : '';
    }

    async shareViaSystem() {
        const link = this.getShareLink();
        if (!link) {
            this.showToast('Enter a valid Google Maps link to share.', 'error');
            return;
        }

        const shareData = {
            title: 'Hunt Map',
            text: link,
            url: link
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
                this.showToast('Shared via device Share menu.', 'success');
                this.updatePreviewStatus('Link successfully sent to the selected app.');
                return;
            }
        } catch (err) {
            // User canceled or not available
            if (err && err.name !== 'AbortError') {
                console.warn('System share failed:', err);
            }
            return;
        }

        // Fallback if Web Share API is not available
        try {
            await navigator.clipboard?.writeText(link);
            this.showToast('Link copied to clipboard. Paste into target app.', 'info');
            this.updatePreviewStatus('Link copied. Paste it into your target app.');
        } catch (_) {
            alert(link);
        }
    }
    init() {
        console.log('Hunt Map Generator initialized');
        this.setupShareControls();
        this.setupEventListeners();
        this.updateActionButtonsState();

        // Keep note input in its original section with the link input
    }

    setupEventListeners() {
        // Setup basic event listeners for existing HTML
        const createBtn = document.getElementById('createBtn');
        if (createBtn) {
            createBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.generateHuntMap();
            });
        }

        const resetBtn = document.getElementById('resetBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.resetForm();
            });
        }

        // Setup form validation
        const mapsUrlInput = document.getElementById('mapsUrl');
        if (mapsUrlInput) {
            mapsUrlInput.addEventListener('input', () => {
                this.validateMapsUrl();
            });
        }

        // Character counter for notes
        const noteTextarea = document.getElementById('note');
        if (noteTextarea) {
            noteTextarea.addEventListener('input', () => {
                this.updateCharCounter();
            });
        }
    }

    setupShareControls() {
        this.downloadFab = document.getElementById('downloadFab');
        this.shareFab = document.getElementById('shareFab');
        this.sharePanel = document.getElementById('sharePanel');
        this.shareMessageField = document.getElementById('shareMessageField');
        this.copyShareMessageBtn = document.getElementById('copyShareMessage');
        this.closeSharePanelBtn = document.getElementById('closeSharePanel');
        this.shareButtons = Array.from(document.querySelectorAll('[data-share-platform]')) || [];

        // Setup tombol preview actions (tombol baru di dalam canvas)
        this.downloadBtnPreview = document.getElementById('downloadBtnPreview');
        this.shareBtnPreview = document.getElementById('shareBtnPreview');
        this.previewActionButtons = document.getElementById('previewActionButtons');

        if (this.downloadFab) {
            this.downloadFab.addEventListener('click', () => this.handleDownload());
        }

        if (this.shareFab) {
            this.shareFab.addEventListener('click', () => this.handleShareClick());
        }

        // Event listeners for new preview buttons
        if (this.downloadBtnPreview) {
            this.downloadBtnPreview.addEventListener('click', () => this.handleDownload());
        }

        if (this.shareBtnPreview) {
            this.shareBtnPreview.addEventListener('click', () => this.handleShareClick());
        }

        if (this.closeSharePanelBtn) {
            this.closeSharePanelBtn.addEventListener('click', () => this.toggleSharePanel(false));
        }

        if (this.copyShareMessageBtn) {
            this.copyShareMessageBtn.addEventListener('click', () => this.copyShareMessage());
        }

        if (this.shareButtons.length > 0) {
            this.shareButtons.forEach((button) => {
                // Disable/hide text-share buttons per new requirement (image only)
                if (button.dataset.shareType === 'text') {
                    button.disabled = true;
                    button.classList.add('hidden');
                    return;
                }
                button.addEventListener('click', () => {
                    const platform = button.dataset.sharePlatform;
                    const type = button.dataset.shareType || 'image';
                    this.openShareChannel(platform, type);
                });
            });
        }
    }

    updateActionButtonsState() {
        const disabled = !this.currentHuntMapId;
        
        if (this.downloadFab) {
            this.downloadFab.disabled = disabled;
        }
        if (this.shareFab) {
            this.shareFab.disabled = disabled;
        }
        // Update tombol preview baru
        if (this.downloadBtnPreview) {
            this.downloadBtnPreview.disabled = disabled;
        }
        if (this.shareBtnPreview) {
            this.shareBtnPreview.disabled = disabled;
        }
        // Show/hide preview action buttons (only after created)
        if (this.previewActionButtons) {
            if (disabled) {
                this.previewActionButtons.classList.add('hidden');
            } else {
                this.previewActionButtons.classList.remove('hidden');
            }
        }
        if (disabled) {
            this.resetShareState();
        }
    }

    setButtonBusy(button, isBusy) {
        if (!button) return;
        const iconElement = button.querySelector('.fab-icon');

        if (isBusy) {
            if (iconElement && !button.dataset.prevIcon) {
                button.dataset.prevIcon = iconElement.textContent;
                iconElement.textContent = '⏳';
            }
            button.disabled = true;
            button.classList.add('is-busy');
        } else {
            if (iconElement && button.dataset.prevIcon) {
                iconElement.textContent = button.dataset.prevIcon;
                delete button.dataset.prevIcon;
            }
            button.disabled = !this.currentHuntMapId;
            button.classList.remove('is-busy');
        }
    }

    async saveEditedCanvas() {
        if (!this.currentHuntMapId) {
            console.warn('[App] No hunt map ID to save edited canvas');
            return null;
        }

        const canvas = document.getElementById('editCanvas');
        if (!canvas) {
            console.warn('[App] Canvas not found');
            return null;
        }

        try {
            // Convert canvas to base64 JPEG
            const imageData = this.getComposedDataUrl(0.92) || canvas.toDataURL('image/jpeg', 0.92);
            
            const note = document.getElementById('note')?.value || '';
            const mapsUrl = this.currentMapsUrl || document.getElementById('mapsUrl')?.value || '';

            console.log('[App] Saving edited canvas to server...');
            
            const response = await fetch('/api/save-edited', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    imageData: imageData,
                    originalUrl: mapsUrl,
                    // Avoid double note overlay on server-side; note already baked into image
                    note: ''
                })
            });

            if (!response.ok) {
                throw new Error('Failed to save edited canvas');
            }

            const result = await response.json();
            this.editedImageId = result.id;
            console.log('[App] Edited canvas saved with ID:', this.editedImageId);
            
            return result;
        } catch (error) {
            console.error('[App] Error saving edited canvas:', error);
            return null;
        }
    }

    async handleDownload() {
        if (!this.currentHuntMapId) {
            this.showToast('Create a hunt map first before downloading.', 'info');
            return;
        }

        // Set busy state for all download buttons
        this.setButtonBusy(this.downloadFab, true);
        if (this.downloadBtnPreview) {
            this.downloadBtnPreview.disabled = true;
            this.downloadBtnPreview.style.opacity = '0.6';
        }
        
        try {
            // Step 1: Save edited canvas with arrows first
            console.log('[App] Saving edited canvas before download...');
            const saveResult = await this.saveEditedCanvas();
            
            if (!saveResult || !saveResult.id) {
                throw new Error('Gagal menyimpan canvas yang sudah diedit');
            }

            // Step 2: Download the edited file
            const downloadUrl = `/api/${saveResult.id}/download`;
            console.log('[App] Downloading from:', downloadUrl);

            const response = await fetch(downloadUrl);
            if (!response.ok) {
                let errorMessage = 'Gagal menyiapkan file download.';
                try {
                    const errorData = await response.json();
                    if (errorData?.error) {
                        errorMessage = errorData.error;
                    }
                } catch (_) {
                    // Ignore JSON parse errors
                }
                this.showToast(errorMessage, 'error');
                return;
            }

            const blob = await response.blob();
            const objectUrl = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = objectUrl;
            anchor.download = `hunt-map-${saveResult.id}.jpg`;
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            window.URL.revokeObjectURL(objectUrl);

            const headerSize = response.headers.get('content-length');
            const sizeBytes = headerSize ? parseInt(headerSize, 10) : blob.size;
            const sizeKb = Math.max(1, Math.round(sizeBytes / 1024));
            this.showToast(`Download successful! File saved (${sizeKb} KB)`, 'success');
            this.updatePreviewStatus(`Hunt map downloaded (${sizeKb} KB)`);
        } catch (error) {
            console.error('Download error:', error);
            this.showToast(error.message || 'Failed to prepare download. Try again.', 'error');
        } finally {
            this.setButtonBusy(this.downloadFab, false);
            if (this.downloadBtnPreview) {
                this.downloadBtnPreview.disabled = false;
                this.downloadBtnPreview.style.opacity = '1';
            }
        }
    }

    async toggleSharePanel(forceState) {
        const shouldOpen = typeof forceState === 'boolean' ? forceState : !this.sharePanelOpen;

        if (!shouldOpen) {
            if (this.sharePanel) {
                this.sharePanel.classList.add('hidden');
            }
            if (this.shareFab) {
                this.shareFab.setAttribute('aria-expanded', 'false');
            }
            if (this.shareBtnPreview) {
                this.shareBtnPreview.setAttribute('aria-expanded', 'false');
            }
            this.sharePanelOpen = false;
            return;
        }

        if (!this.currentHuntMapId) {
            this.showToast('Create a hunt map first before sharing.', 'info');
            return;
        }

        // Set busy state
        this.setButtonBusy(this.shareFab, true);
        if (this.shareBtnPreview) {
            this.shareBtnPreview.disabled = true;
            this.shareBtnPreview.style.opacity = '0.6';
        }

        try {
            await this.prepareShareData();
            if (!this.shareData) {
                return;
            }

            if (this.sharePanel) {
                this.sharePanel.classList.remove('hidden');
            }
            if (this.shareFab) {
                this.shareFab.setAttribute('aria-expanded', 'true');
            }
            if (this.shareBtnPreview) {
                this.shareBtnPreview.setAttribute('aria-expanded', 'true');
            }
            this.sharePanelOpen = true;
            this.updatePreviewStatus('Ready to share. Choose text or image platform below.');
        } catch (error) {
            // Error sudah ditangani di prepareShareData
        } finally {
            this.setButtonBusy(this.shareFab, false);
            if (this.shareBtnPreview) {
                this.shareBtnPreview.disabled = false;
                this.shareBtnPreview.style.opacity = '1';
            }
        }
    }

    async prepareShareData() {
        if (!this.currentHuntMapId) return null;
        if (this.shareFetching) return this.shareData;
        if (this.shareData && this.shareData.sourceId === this.editedImageId) return this.shareData;

        this.shareFetching = true;
        this.setButtonBusy(this.shareFab, true);
        try {
            // Save edited canvas to ensure latest image exists
            console.log('[App] Saving edited canvas before share (image-only)...');
            const saveResult = await this.saveEditedCanvas();
            if (!saveResult || !saveResult.id) {
                throw new Error('Failed to save edited canvas');
            }

            // Image-only share data: caption is note only, no links
            const noteText = (document.getElementById('note')?.value || '').trim();
            const data = {
                id: saveResult.id,
                shareMessage: noteText,
                categories: {
                    image: {
                        description: 'Share edited image (no links)',
                        platforms: {
                            whatsapp: { directLink: null },
                            telegram: { directLink: null },
                            instagram: { directLink: null },
                            facebook: { directLink: null }
                        }
                    }
                }
            };
            this.shareData = { ...data, sourceId: this.editedImageId };
            this.populateSharePanel(this.shareData);
            return this.shareData;
        } catch (error) {
            console.error('Share data error (image-only):', error);
            // Do not surface server share error anymore; keep panel usable
            return null;
        } finally {
            this.shareFetching = false;
            this.setButtonBusy(this.shareFab, false);
        }
    }

    populateSharePanel(data) {
        if (!data) return;
        if (this.shareMessageField) {
            this.shareMessageField.value = data.shareMessage || '';
            this.shareMessageField.scrollTop = 0;
        }
    }

    async openShareChannel(platform, type = 'image') {
        if (!this.currentHuntMapId) {
            this.showToast('Create a hunt map first before sharing.', 'info');
            return;
        }

        if (!platform) {
            this.showToast('Share platform not found.', 'error');
            return;
        }

        // Only image sharing is allowed
        if (type !== 'image') {
            this.showToast('Only image sharing is enabled.', 'info');
            return;
        }

        // Ensure latest edited image is saved, then download
        try {
            await this.handleDownload();
            const noteText = (document.getElementById('note')?.value || '').trim();
            if (platform === 'instagram' && noteText) {
                try {
                    await navigator.clipboard.writeText(noteText);
                    this.showToast('Caption copied. Open Instagram and upload the image.', 'success');
                } catch (_) {
                    this.showToast('Open Instagram and upload the image. Copy caption manually if needed.', 'info');
                }
            } else {
                this.showToast(`Image downloaded. Open ${platform} and upload the image.`, 'info');
            }
        } catch (e) {
            console.error('Image-only share error:', e);
            this.showToast('Failed to prepare image for sharing.', 'error');
        }
    }

    async copyShareMessage() {
        if (!this.shareMessageField) {
            return;
        }

        const message = this.shareMessageField.value?.trim();
        if (!message) {
            this.showToast('No caption available to copy.', 'info');
            return;
        }

        try {
            await navigator.clipboard.writeText(message);
            this.showToast('Caption successfully copied to clipboard.', 'success');
        } catch (error) {
            console.error('Clipboard error:', error);
            this.showToast('Cannot copy automatically. Please copy manually.', 'error');
        }
    }

    resetShareState() {
        this.shareData = null;
        this.sharePanelOpen = false;
        this.shareFetching = false;
        if (this.sharePanel) {
            this.sharePanel.classList.add('hidden');
        }
        if (this.shareMessageField) {
            this.shareMessageField.value = '';
        }
        if (this.shareFab) {
            this.shareFab.setAttribute('aria-expanded', 'false');
        }
    }

    updatePreviewStatus(message) {
        if (!message) return;
        const statusElement = document.getElementById('previewStatus');
        if (statusElement) {
            statusElement.textContent = message;
        }
    }

    async generateHuntMap() {
        console.log('🚀 Starting hunt map generation...');
        
        try {
            // 1. Validate DOM elements exist
            const mapsUrlElement = document.getElementById('mapsUrl');
            const noteElement = document.getElementById('note');
            
            if (!mapsUrlElement) {
                throw new Error('Maps URL input element not found');
            }
            
            const mapsUrl = mapsUrlElement.value?.trim();
            const noteText = noteElement?.value?.trim() || '';
            
            console.log('📍 Input validation:', { mapsUrl, noteLength: noteText.length });
            
            // 2. Validate URL format
            if (!mapsUrl) {
                this.showToast('Please enter a Google Maps URL', 'error');
                return;
            }
            
            if (!this.isValidMapsUrl(mapsUrl)) {
                this.showToast('Invalid URL. Use a Google Maps or Street View link', 'error');
                console.error('❌ Invalid URL format:', mapsUrl);
                return;
            }
            
            console.log('✅ URL validation passed');
            
            // 3. Check server availability
            this.setLoading(true);
            console.log('🔄 Calling backend API...');
            
            // Add timeout to prevent hanging
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
            
            try {
                const response = await fetch('/api/create', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        maps_short_url: mapsUrl,
                        note: noteText
                    }),
                    signal: controller.signal
                });
                
                clearTimeout(timeoutId);
                console.log('📡 Server response status:', response.status);
                
                // 4. Parse server response
                let result;
                try {
                    result = await response.json();
                    console.log('📋 Server response data:', result);
                } catch (parseError) {
                    console.error('❌ Response parsing error:', parseError);
                    throw new Error('Server response tidak valid - format JSON rusak');
                }

                // 5. Handle server errors
                if (!response.ok) {
                    const errorMsg = result.error || `HTTP ${response.status}: ${response.statusText}`;
                    console.error('❌ Server error response:', { status: response.status, result });
                    
                    // Provide specific error messages based on status code
                    if (response.status === 400) {
                        throw new Error('URL tidak valid atau tidak dapat diakses');
                    } else if (response.status === 500) {
                        throw new Error('Server error: ' + (result.error || 'Terjadi kesalahan pada server'));
                    } else {
                        throw new Error(errorMsg);
                    }
                }
                
                // 6. Validate response structure
                if (!result || typeof result !== 'object') {
                    throw new Error('Server response format tidak valid');
                }
                
                if (!result.id) {
                    throw new Error('Server tidak mengembalikan ID hunt map');
                }
                
                if (!result.with_note_url) {
                    throw new Error('Server tidak mengembalikan URL gambar');
                }
                
                // 7. Success handling
                console.log('✅ Hunt map generation successful:', result.id);
                this.resetShareState();
                this.currentHuntMapId = result.id;
                this.currentMapsUrl = mapsUrl;
                this.updateActionButtonsState();
                this.showPreview(result.with_note_url);
                this.updatePreviewStatus('Hunt map is ready to edit. Use the download or share buttons below.');
                this.showToast('Hunt map successfully created!', 'success');
                
            } catch (fetchError) {
                clearTimeout(timeoutId);
                
                if (fetchError.name === 'AbortError') {
                    throw new Error('Timeout: Server terlalu lama merespons (>30 detik)');
                }
                
                if (fetchError instanceof TypeError) {
                    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.');
                }
                
                throw fetchError;
            }
            
        } catch (error) {
            console.error('🚨 Hunt map generation error:', {
                message: error.message,
                stack: error.stack,
                timestamp: new Date().toISOString()
            });
            
            // User-friendly error messages
            let userMessage = 'Gagal membuat hunt map. ';
            
            if (error.message.includes('tidak dapat terhubung')) {
                userMessage += 'Periksa koneksi internet dan coba lagi.';
            } else if (error.message.includes('Timeout')) {
                userMessage += 'Server terlalu lama merespons. Coba lagi dalam beberapa saat.';
            } else if (error.message.includes('Server error')) {
                userMessage += 'Terjadi masalah pada server. Coba lagi nanti.';
            } else {
                userMessage += error.message || 'Silakan coba lagi.';
            }
            
            this.showToast(userMessage, 'error');
            
        } finally {
            this.setLoading(false);
            console.log('🏁 Hunt map generation process completed');
        }
    }

    resetForm() {
        const mapsUrlInput = document.getElementById('mapsUrl');
        const noteInput = document.getElementById('note');
        
        if (mapsUrlInput) mapsUrlInput.value = '';
        if (noteInput) noteInput.value = '';
        
        this.hidePreview();
        this.updateCharCounter();
        this.validateMapsUrl(); // Re-validate to disable create button
        this.showToast('Form successfully reset', 'info');
    }

    validateMapsUrl() {
        const mapsUrl = document.getElementById('mapsUrl').value;
        const createBtn = document.getElementById('createBtn');
        
        if (mapsUrl && this.isValidMapsUrl(mapsUrl)) {
            createBtn.disabled = false;
            this.updateActionButtonsState();
            return true;
        } else {
            createBtn.disabled = true;
            this.updateActionButtonsState();
            return false;
        }
    }

    isValidMapsUrl(url) {
        const patterns = [
            /^https:\/\/maps\.app\.goo\.gl\/.+/,
            /^https:\/\/www\.google\.com\/maps\/.+/,
            /^https:\/\/goo\.gl\/maps\/.+/
        ];
        return patterns.some(pattern => pattern.test(url));
    }

    updateCharCounter() {
        const noteTextarea = document.getElementById('note');
        const charCount = document.getElementById('charCount');
        
        if (noteTextarea && charCount) {
            const length = noteTextarea.value.length;
            charCount.textContent = `${length}/500`;
            
            if (length > 450) {
                charCount.style.color = '#ef4444';
            } else {
                charCount.style.color = '';
            }
        }
    }

    setLoading(isLoading) {
        const createBtn = document.getElementById('createBtn');
        const btnText = document.getElementById('btnText');
        const loadingSpinner = document.getElementById('loadingSpinner');
        
        if (createBtn && btnText && loadingSpinner) {
            createBtn.disabled = isLoading;
            
            if (isLoading) {
                btnText.textContent = 'Memproses...';
                loadingSpinner.classList.remove('hidden');
            } else {
                btnText.textContent = '📸 Buat Screenshot';
                loadingSpinner.classList.add('hidden');
            }
        }
    }

    showPreview(imagePath) {
        const previewControls = document.getElementById('previewControls');
        const canvas = document.getElementById('editCanvas');
        const emptyState = document.getElementById('emptyState');
        
        console.log('[App] showPreview called with:', imagePath);
        
        if (previewControls) {
            previewControls.classList.remove('hidden');
        }

        // Hide empty state
        if (emptyState) {
            emptyState.classList.add('hidden');
        }

        // Load image into canvas for sharing
        if (canvas && imagePath) {
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            img.onload = () => {
                // Resize canvas to match image
                canvas.width = img.width;
                canvas.height = img.height;
                
                // Clear canvas and draw image
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
                
                // Show canvas and hide empty state
                canvas.classList.remove('hidden');
                
                // Store base image for drawing tools
                canvas.dataset.baseImage = imagePath;

                // Note input stays in the link input section
                
                // Initialize drawing tools
                if (!this.drawingTools) {
                    this.drawingTools = new DrawingToolsManager(canvas);
                }
                this.drawingTools.showEditTools();

                // Bind long-press delete on arrow (2s) without interfering with draw
                if (canvas && !canvas.dataset.deleteBinded) {
                    canvas.dataset.deleteBinded = '1';
                    let deleteTimer = null;
                    let startX = 0, startY = 0;
                    const tol = 12;
                    const nearArrow = (x, y) => {
                        const d = (this.drawingTools && this.drawingTools.drawings && this.drawingTools.drawings[0]) || null;
                        if (!d) return false;
                        // distance from point to segment
                        const ax = d.startX, ay = d.startY, bx = d.endX, by = d.endY;
                        const dx = bx - ax, dy = by - ay;
                        const len2 = dx*dx + dy*dy || 1;
                        let t = ((x - ax)*dx + (y - ay)*dy) / len2; t = Math.max(0, Math.min(1, t));
                        const px = ax + t*dx, py = ay + t*dy;
                        const dist = Math.hypot(x - px, y - py);
                        return dist <= Math.max(tol, this.drawingTools.currentSize * 2);
                    };
                    canvas.addEventListener('touchstart', (e) => {
                        if (!this.drawingTools || !this.drawingTools.drawings || !this.drawingTools.drawings.length) return;
                        const t = e.touches && e.touches[0]; if (!t) return;
                        startX = t.clientX; startY = t.clientY;
                        if (!nearArrow(startX, startY)) return;
                        deleteTimer = setTimeout(() => {
                            this.drawingTools.drawings = [];
                            this.drawingTools.redrawCanvas();
                            deleteTimer = null;
                        }, 2000);
                    }, { passive: true });
                    canvas.addEventListener('touchmove', (e) => {
                        if (!deleteTimer) return;
                        const t = e.touches && e.touches[0]; if (!t) return;
                        const moved = Math.hypot(t.clientX - startX, t.clientY - startY);
                        if (moved > tol) { clearTimeout(deleteTimer); deleteTimer = null; }
                    }, { passive: true });
                    canvas.addEventListener('touchend', () => { if (deleteTimer) { clearTimeout(deleteTimer); deleteTimer = null; } }, { passive: true });
                }

                console.log('[App] Canvas loaded with image:', canvas.width, 'x', canvas.height);
                this.showToast('Hunt map successfully loaded! Press and hold 1s, then drag to create an arrow. Hold 2s on the arrow to delete..', 'success');
                this.updatePreviewStatus('Hunt map is ready to edit. Use the download or share buttons below.');
                this.updateActionButtonsState();
            };
            
            img.onerror = (error) => {
                console.error('[App] Failed to load image:', imagePath, error);
                this.showToast('Failed to load hunt map image', 'error');
                this.updatePreviewStatus('Failed to load hunt map image. Try again.');

                // Show empty state again on error
                if (emptyState) {
                    emptyState.classList.remove('hidden');
                }
            };            img.crossOrigin = 'anonymous'; // Handle CORS if needed
            img.src = imagePath;
        } else {
            console.error('[App] Canvas or imagePath missing:', { canvas: !!canvas, imagePath });
        }
    }

    hidePreview() {
        const previewControls = document.getElementById('previewControls');
        const canvas = document.getElementById('editCanvas');
        const emptyState = document.getElementById('emptyState');
        
        if (previewControls) {
            previewControls.classList.add('hidden');
        }
        
        if (canvas) {
            canvas.classList.add('hidden');
        }
        
        // Hide drawing tools when preview is hidden
        if (this.drawingTools) {
            this.drawingTools.hideEditTools();
        }
        
        if (emptyState) {
            emptyState.classList.remove('hidden');
        }

        this.resetShareState();
        this.currentHuntMapId = null;
        this.currentMapsUrl = null;
        this.editedImageId = null; // Reset edited image ID
        this.updateActionButtonsState();
        this.updatePreviewStatus('Ready to create a new screenshot.');
        // Note input remains visible in the input section
        console.log('[App] Preview hidden');
    }

    showToast(message, type = 'info') {
        // Simple console log instead of toast UI
        const icon = type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ';
        console.log(`${icon} [${type.toUpperCase()}]: ${message}`);
        
        // Optional: Show browser alert for errors
        if (type === 'error') {
            alert(message);
        }
    }

    logError(error) {
        console.error('Hunt Map Error:', error);
    }
}

// Canvas Drawing Tools Manager - Simplified for Arrow Only
class DrawingToolsManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.currentTool = 'arrow'; // Fixed to arrow only
        this.currentMode = 'draw'; // draw or erase
        this.currentColor = '#ff0000'; // Fixed red color
        this.isMobile = this.detectMobile();
        this.currentSize = this.isMobile ? 6 : 4; // Larger size for mobile
        this.isDrawing = false;
        this.startX = 0;
        this.startY = 0;
        this.lastTouchX = 0;
        this.lastTouchY = 0;
        this.drawings = [];
        // Long-press gesture state (to avoid blocking scroll)
        this.longPressTimer = null;
        this.longPressActive = false;
        this.longPressStartX = 0;
        this.longPressStartY = 0;
        this.longPressThreshold = 1000; // ms (1s to start drawing)
        this.longPressMoveTolerance = this.isMobile ? 12 : 8; // px
        
        this.init();
    }
    
    detectMobile() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
               ('ontouchstart' in window) || 
               (window.innerWidth <= 768);
    }
    
    init() {
        this.setupEventListeners();
        this.setupModeButtons();
        this.updateCursorStyle();
    }
    
    setupEventListeners() {
        // Mouse events for desktop with 1s hold-to-draw and 2s hold-to-delete
        this.mousePressTimer = null;
        this.mousePressActive = false;
        this.mouseStartX = 0;
        this.mouseStartY = 0;
        this.deleteMouseTimer = null;
        const moveTol = this.longPressMoveTolerance;

        const isNearArrow = (x, y) => {
            const d = (this.drawings && this.drawings[0]) || null;
            if (!d) return false;
            const ax = d.startX, ay = d.startY, bx = d.endX, by = d.endY;
            const dx = bx - ax, dy = by - ay;
            const len2 = dx*dx + dy*dy || 1;
            let t = ((x - ax)*dx + (y - ay)*dy) / len2; t = Math.max(0, Math.min(1, t));
            const px = ax + t*dx, py = ay + t*dy;
            const dist = Math.hypot(x - px, y - py);
            return dist <= Math.max(moveTol, this.currentSize * 2);
        };

        this.canvas.addEventListener('mousedown', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.mouseStartX = e.clientX; this.mouseStartY = e.clientY;
            this.mousePressActive = false;

            // If pressing on existing arrow -> arm delete timer (2s)
            if (isNearArrow(x, y)) {
                if (this.deleteMouseTimer) clearTimeout(this.deleteMouseTimer);
                this.deleteMouseTimer = setTimeout(() => {
                    this.drawings = [];
                    this.redrawCanvas();
                    this.deleteMouseTimer = null;
                }, 2000);
                return; // do not arm draw timer when targeting delete
            }

            // Arm 1s draw timer
            if (this.mousePressTimer) clearTimeout(this.mousePressTimer);
            this.mousePressTimer = setTimeout(() => {
                this.mousePressActive = true;
                this.startDrawing(e);
            }, this.longPressThreshold);
        });

        this.canvas.addEventListener('mousemove', (e) => {
            const moved = Math.hypot(e.clientX - this.mouseStartX, e.clientY - this.mouseStartY);
            // Cancel pending delete if user moves
            if (this.deleteMouseTimer && moved > moveTol) {
                clearTimeout(this.deleteMouseTimer);
                this.deleteMouseTimer = null;
            }
            if (!this.mousePressActive) {
                // Cancel draw long-press if moved too much before activation
                if (this.mousePressTimer && moved > moveTol) {
                    clearTimeout(this.mousePressTimer);
                    this.mousePressTimer = null;
                }
                return;
            }
            this.draw(e);
        });

        const endMouse = (e) => {
            if (this.deleteMouseTimer) { clearTimeout(this.deleteMouseTimer); this.deleteMouseTimer = null; }
            if (this.mousePressTimer) { clearTimeout(this.mousePressTimer); this.mousePressTimer = null; }
            if (this.mousePressActive) {
                this.stopDrawing(e);
            }
            this.mousePressActive = false;
        };
        this.canvas.addEventListener('mouseup', endMouse);
        this.canvas.addEventListener('mouseout', endMouse);
        
        // Touch events for mobile - Long press to draw, do not block scroll by default
        this.canvas.addEventListener('touchstart', (e) => {
            this.handleTouchStart(e);
        }, { passive: true });
        
        this.canvas.addEventListener('touchmove', (e) => {
            this.handleTouchMove(e);
        }, { passive: false });
        
        this.canvas.addEventListener('touchend', (e) => {
            this.handleTouchEnd(e);
        }, { passive: false });
        
        this.canvas.addEventListener('touchcancel', (e) => {
            this.handleTouchEnd(e);
        }, { passive: false });
    }
    
    // Touch event handlers for mobile
    handleTouchStart(e) {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        this.longPressActive = false;
        this.longPressStartX = touch.clientX;
        this.longPressStartY = touch.clientY;
        if (this.longPressTimer) clearTimeout(this.longPressTimer);
        this.longPressTimer = setTimeout(() => {
            // Activate drawing after long-press
            this.longPressActive = true;
            try { this.canvas.style.touchAction = 'none'; } catch (_) {}
            const evt = this.createTouchEvent(touch);
            this.startDrawing(evt);
        }, this.longPressThreshold);
    }
    
    handleTouchMove(e) {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        const dx = touch.clientX - this.longPressStartX;
        const dy = touch.clientY - this.longPressStartY;
        const moved = Math.hypot(dx, dy);
        
        if (!this.longPressActive) {
            // If finger moved (scrolling/dragging), cancel long press and allow default scroll
            if (moved > this.longPressMoveTolerance) {
                if (this.longPressTimer) {
                    clearTimeout(this.longPressTimer);
                    this.longPressTimer = null;
                }
            }
            return; // do not prevent default; allow scroll
        }
        
        // Drawing in progress
        e.preventDefault();
        const evt = this.createTouchEvent(touch);
        this.draw(evt);
    }
    
    handleTouchEnd(e) {
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }
        if (!this.longPressActive) {
            // Not a drawing gesture; let it behave like a tap/scroll end
            return;
        }
        e.preventDefault();
        if (this.isDrawing) {
            const touch = e.changedTouches ? e.changedTouches[0] : null;
            const evt = touch ? this.createTouchEvent(touch) : { clientX: this.lastTouchX || 0, clientY: this.lastTouchY || 0 };
            this.stopDrawing(evt);
        }
        this.longPressActive = false;
        try { this.canvas.style.touchAction = 'auto'; } catch (_) {}
    }
    
    createTouchEvent(touch) {
        // Store last touch position
        this.lastTouchX = touch.clientX;
        this.lastTouchY = touch.clientY;
        
        return {
            clientX: touch.clientX,
            clientY: touch.clientY,
            preventDefault: () => {},
            stopPropagation: () => {}
        };
    }
    
    setupModeButtons() {
        const modeButtons = document.querySelectorAll('.mode-btn[data-mode]');
        modeButtons.forEach(button => {
            button.addEventListener('click', () => {
                this.setMode(button.dataset.mode);
                this.updateModeButtonsState();
                this.updateCursorStyle();
                this.updateToolsInfo();
            });
        });
    }
    
    setMode(mode) {
        this.currentMode = mode;
    }
    
    updateModeButtonsState() {
        const modeButtons = document.querySelectorAll('.mode-btn[data-mode]');
        modeButtons.forEach(button => {
            button.classList.toggle('active', button.dataset.mode === this.currentMode);
        });
    }
    
    updateToolsInfo() {
        const toolsInfo = document.querySelector('.tools-info');
        if (toolsInfo) {
            if (this.currentMode === 'draw') {
                toolsInfo.textContent = 'Klik dan drag untuk menggambar panah petunjuk arah';
            } else if (this.currentMode === 'erase') {
                toolsInfo.textContent = 'Klik pada panah untuk menghapusnya';
            }
        }
    }
    
    updateCursorStyle() {
        // Set cursor based on mode
        if (this.currentMode === 'draw') {
            this.canvas.style.cursor = 'crosshair';
        } else if (this.currentMode === 'erase') {
            this.canvas.style.cursor = 'pointer';
        }
    }
    
    getCanvasCoordinates(event) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        
        // Handle both mouse and touch events
        const clientX = event.clientX || (event.touches && event.touches[0] ? event.touches[0].clientX : 0);
        const clientY = event.clientY || (event.touches && event.touches[0] ? event.touches[0].clientY : 0);
        
        const x = (clientX - rect.left) * scaleX;
        const y = (clientY - rect.top) * scaleY;
        
        // Clamp coordinates to canvas bounds
        const clampedX = Math.max(0, Math.min(x, this.canvas.width));
        const clampedY = Math.max(0, Math.min(y, this.canvas.height));
        
        return {
            x: clampedX,
            y: clampedY
        };
    }
    
    startDrawing(event) {
        const coords = this.getCanvasCoordinates(event);
        
        if (this.currentMode === 'erase') {
            // Erase mode - find and remove arrow
            this.eraseArrowAt(coords.x, coords.y);
            return;
        }
        
        // Draw mode
        this.isDrawing = true;
        this.startX = coords.x;
        this.startY = coords.y;
    }
    
    eraseArrowAt(x, y) {
        // Find arrow that contains the click point
        for (let i = this.drawings.length - 1; i >= 0; i--) {
            const drawing = this.drawings[i];
            if (this.isPointOnArrow(x, y, drawing)) {
                // Remove the arrow
                this.drawings.splice(i, 1);
                this.redrawCanvas();
                break; // Only remove one arrow at a time
            }
        }
    }
    
    isPointOnArrow(x, y, drawing) {
        const threshold = 15; // Click tolerance
        
        // Check if point is near the arrow line
        const distance = this.distanceToLineSegment(
            x, y,
            drawing.startX, drawing.startY,
            drawing.endX, drawing.endY
        );
        
        return distance <= threshold;
    }
    
    distanceToLineSegment(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);
        
        if (length === 0) return Math.sqrt((px - x1) * (px - x1) + (py - y1) * (py - y1));
        
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (length * length)));
        const projection_x = x1 + t * dx;
        const projection_y = y1 + t * dy;
        
        return Math.sqrt((px - projection_x) * (px - projection_x) + (py - projection_y) * (py - projection_y));
    }
    
    draw(event) {
        if (!this.isDrawing || this.currentMode !== 'draw') return;
        
        const coords = this.getCanvasCoordinates(event);
        
        // Only draw preview if there's actual movement - adjust for mobile
        const minDistance = this.isMobile ? 8 : 5;
        const distance = Math.sqrt(Math.pow(coords.x - this.startX, 2) + Math.pow(coords.y - this.startY, 2));
        if (distance < minDistance) return; // Minimum distance to avoid jitter
        
        // Clear canvas and redraw everything
        this.redrawCanvas();
        
        // Draw current arrow preview
        this.drawArrow(this.startX, this.startY, coords.x, coords.y);
    }
    
    stopDrawing(event) {
        if (!this.isDrawing || this.currentMode !== 'draw') return;
        
        this.isDrawing = false;
        const coords = this.getCanvasCoordinates(event);
        
        // Only create arrow if there's minimum distance - adjust for mobile
        const minCreateDistance = this.isMobile ? 15 : 10;
        const distance = Math.sqrt(Math.pow(coords.x - this.startX, 2) + Math.pow(coords.y - this.startY, 2));
        if (distance < minCreateDistance) {
            // Too short, just redraw without adding
            this.redrawCanvas();
            return;
        }
        
        // Add final arrow to drawings array
        const drawing = {
            tool: 'arrow',
            startX: this.startX,
            startY: this.startY,
            endX: coords.x,
            endY: coords.y,
            color: this.currentColor,
            size: this.currentSize
        };
        
        // Single-arrow policy: keep only the latest arrow
        this.drawings = [drawing];
        this.redrawCanvas();
    }
    
    drawArrow(startX, startY, endX, endY) {
        // Calculate arrow properties - adjust for mobile
        const baseHeadLength = this.isMobile ? 20 : 15;
        const headLength = baseHeadLength + (this.currentSize * 3); // Arrow head size
        const headAngle = Math.PI / 6; // 30 degrees
        const angle = Math.atan2(endY - startY, endX - startX);

        // Offset the arrow tip forward so finger/cursor does not cover it
        const dx = endX - startY + (startY - startY); // placeholder to keep context
        const vx = Math.cos(angle);
        const vy = Math.sin(angle);
        const tipOffset = this.isMobile ? 18 : 10; // px
        const dispEndX = endX + vx * tipOffset;
        const dispEndY = endY + vy * tipOffset;
        
        // Set line style
        this.ctx.lineWidth = this.currentSize;
        this.ctx.strokeStyle = this.currentColor;
        this.ctx.fillStyle = this.currentColor;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        // Draw arrow shaft (line from start to end)
        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        this.ctx.lineTo(dispEndX, dispEndY);
        this.ctx.stroke();
        
        // Calculate arrow head points
        const headPoint1X = dispEndX - headLength * Math.cos(angle - headAngle);
        const headPoint1Y = dispEndY - headLength * Math.sin(angle - headAngle);
        const headPoint2X = dispEndX - headLength * Math.cos(angle + headAngle);
        const headPoint2Y = dispEndY - headLength * Math.sin(angle + headAngle);
        
        // Draw filled arrow head
        this.ctx.beginPath();
        this.ctx.moveTo(dispEndX, dispEndY);
        this.ctx.lineTo(headPoint1X, headPoint1Y);
        this.ctx.lineTo(headPoint2X, headPoint2Y);
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();
    }
    
    redrawCanvas() {
        // Clear and redraw the base image
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Redraw base image if exists
        const baseImage = this.canvas.dataset.baseImage;
        if (baseImage) {
            const img = new Image();
            img.onload = () => {
                this.ctx.drawImage(img, 0, 0);
                this.redrawDrawings();
            };
            img.onerror = () => {
                console.error('[DrawingTools] Failed to load base image for redraw');
                this.redrawDrawings();
            };
            img.crossOrigin = 'anonymous';
            img.src = baseImage;
        } else {
            this.redrawDrawings();
        }
    }
    
    redrawDrawings() {
        // Redraw all arrows
        this.drawings.forEach(drawing => {
            this.ctx.strokeStyle = drawing.color;
            this.ctx.fillStyle = drawing.color;
            this.ctx.lineWidth = drawing.size;
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
            
            this.drawArrow(drawing.startX, drawing.startY, drawing.endX, drawing.endY);
        });
    }
    
    // Show/hide edit tools
    showEditTools() {
        const editTools = document.querySelector('.edit-tools');
        if (editTools) {
            editTools.classList.remove('hidden');
        }
    }
    
    hideEditTools() {
        const editTools = document.querySelector('.edit-tools');
        if (editTools) {
            editTools.classList.add('hidden');
        }
    }
}

// Global error handler
window.addEventListener('error', function(event) {
    console.error('Global error:', event.error);
});

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    try {
        window.huntMapApp = new HuntMapGenerator();
        // Remove legacy edit tools panel if still present
        try {
            const legacy = document.getElementById('editTools');
            if (legacy && legacy.parentElement) {
                legacy.parentElement.removeChild(legacy);
            }
        } catch (_) {}
    } catch (error) {
        console.error('Failed to initialize Hunt Map App:', error);
    }
});

