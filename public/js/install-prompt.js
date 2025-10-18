/**
 * Install App Prompt Handler
 * Manages PWA installation prompts for different browsers and platforms
 */

class InstallPrompt {
    constructor() {
        this.deferredPrompt = null;
        this.banner = null;
        this.iosModal = null;
        this.isIOS = this.detectIOS();
        this.isStandalone = this.detectStandalone();
        this.hasPromptedBefore = localStorage.getItem('installPromptDismissed') === 'true';
        
        this.init();
    }

    /**
     * Initialize install prompt
     */
    init() {
        // Don't show if already installed or dismissed
        if (this.isStandalone || this.hasPromptedBefore) {
            return;
        }

        // Create banner HTML
        this.createBanner();

        // Listen for beforeinstallprompt event (Chrome, Edge, etc.)
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            this.showBanner();
        });

        // For iOS, show after a short delay if not installed
        if (this.isIOS && !this.isStandalone) {
            setTimeout(() => {
                this.showBanner();
            }, 3000); // Show after 3 seconds
        }

        // Track installation
        window.addEventListener('appinstalled', () => {
            console.log('[Install] PWA installed successfully');
            this.hideBanner();
            localStorage.setItem('appInstalled', 'true');
        });
    }

    /**
     * Detect if device is iOS
     */
    detectIOS() {
        const userAgent = window.navigator.userAgent.toLowerCase();
        return /iphone|ipad|ipod/.test(userAgent);
    }

    /**
     * Detect if app is running in standalone mode
     */
    detectStandalone() {
        return window.matchMedia('(display-mode: standalone)').matches ||
               window.navigator.standalone === true;
    }

    /**
     * Create install banner HTML
     */
    createBanner() {
        // Create banner element
        this.banner = document.createElement('div');
        this.banner.className = 'install-banner';
        this.banner.innerHTML = `
            <div class="install-banner-content">
                <div class="install-app-icon">
                    <img src="/icons/logo.svg" alt="Hunt Map Icon">
                </div>
                <div class="install-banner-text">
                    <h3 class="install-banner-title">Install Hunt Map App</h3>
                    <p class="install-banner-subtitle">Get quick access and work offline</p>
                </div>
                <div class="install-banner-actions">
                    <button class="install-btn" id="installBtn">
                        <span>📥 Install</span>
                    </button>
                    <button class="install-close-btn" id="installCloseBtn" title="Maybe later">
                        <span>✕</span>
                    </button>
                </div>
            </div>
        `;

        // Add to page
        document.body.appendChild(this.banner);

        // Attach event listeners
        document.getElementById('installBtn').addEventListener('click', () => {
            this.handleInstall();
        });

        document.getElementById('installCloseBtn').addEventListener('click', () => {
            this.dismissBanner();
        });

        // Create iOS modal
        if (this.isIOS) {
            this.createIOSModal();
        }
    }

    /**
     * Create iOS install instructions modal
     */
    createIOSModal() {
        this.iosModal = document.createElement('div');
        this.iosModal.className = 'ios-install-modal';
        this.iosModal.innerHTML = `
            <div class="ios-install-content">
                <div class="ios-install-header">
                    <div class="ios-install-icon">
                        <img src="/icons/logo.svg" alt="Hunt Map">
                    </div>
                    <h3 class="ios-install-title">Install Hunt Map</h3>
                    <p class="ios-install-subtitle">Add to your home screen for quick access</p>
                </div>
                
                <div class="ios-install-steps">
                    <div class="ios-install-step">
                        <div class="ios-install-step-number">1</div>
                        <div class="ios-install-step-text">
                            Tap the <strong>Share</strong> button 
                            <span class="ios-install-step-icon">⎋</span> 
                            at the bottom of Safari
                        </div>
                    </div>
                    
                    <div class="ios-install-step">
                        <div class="ios-install-step-number">2</div>
                        <div class="ios-install-step-text">
                            Scroll down and tap 
                            <strong>"Add to Home Screen"</strong> 
                            <span class="ios-install-step-icon">📱</span>
                        </div>
                    </div>
                    
                    <div class="ios-install-step">
                        <div class="ios-install-step-number">3</div>
                        <div class="ios-install-step-text">
                            Tap <strong>"Add"</strong> to install the app
                            <span class="ios-install-step-icon">✓</span>
                        </div>
                    </div>
                </div>
                
                <div class="ios-install-actions">
                    <button class="ios-install-btn ios-install-btn-primary" id="iosInstallGotIt">
                        Got it!
                    </button>
                    <button class="ios-install-btn ios-install-btn-secondary" id="iosInstallDismiss">
                        Maybe later
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(this.iosModal);

        // Attach event listeners
        document.getElementById('iosInstallGotIt').addEventListener('click', () => {
            this.hideIOSModal();
        });

        document.getElementById('iosInstallDismiss').addEventListener('click', () => {
            this.hideIOSModal();
            this.dismissBanner();
        });

        // Close on backdrop click
        this.iosModal.addEventListener('click', (e) => {
            if (e.target === this.iosModal) {
                this.hideIOSModal();
            }
        });
    }

    /**
     * Show install banner
     */
    showBanner() {
        if (!this.banner) return;
        
        // Show banner after a small delay
        setTimeout(() => {
            this.banner.classList.add('show');
        }, 500);
    }

    /**
     * Hide install banner
     */
    hideBanner() {
        if (!this.banner) return;
        
        this.banner.classList.remove('show');
        setTimeout(() => {
            if (this.banner && this.banner.parentNode) {
                this.banner.parentNode.removeChild(this.banner);
            }
        }, 400);
    }

    /**
     * Dismiss banner (don't show again for a while)
     */
    dismissBanner() {
        this.hideBanner();
        localStorage.setItem('installPromptDismissed', 'true');
        
        // Show again after 7 days
        setTimeout(() => {
            localStorage.removeItem('installPromptDismissed');
        }, 7 * 24 * 60 * 60 * 1000);
    }

    /**
     * Show iOS install modal
     */
    showIOSModal() {
        if (this.iosModal) {
            this.iosModal.classList.add('show');
        }
    }

    /**
     * Hide iOS install modal
     */
    hideIOSModal() {
        if (this.iosModal) {
            this.iosModal.classList.remove('show');
        }
    }

    /**
     * Handle install button click
     */
    async handleInstall() {
        // iOS - show instructions
        if (this.isIOS) {
            this.showIOSModal();
            return;
        }

        // Chrome/Edge - use native prompt
        if (!this.deferredPrompt) {
            console.log('[Install] Install prompt not available');
            alert('Please use your browser\'s menu to install this app');
            return;
        }

        try {
            // Show native install prompt
            this.deferredPrompt.prompt();
            
            // Wait for user response
            const { outcome } = await this.deferredPrompt.userChoice;
            
            console.log(`[Install] User response: ${outcome}`);
            
            if (outcome === 'accepted') {
                console.log('[Install] User accepted installation');
                this.hideBanner();
            } else {
                console.log('[Install] User dismissed installation');
            }
            
            // Clear the prompt
            this.deferredPrompt = null;
            
        } catch (error) {
            console.error('[Install] Error showing install prompt:', error);
        }
    }

    /**
     * Check if app can be installed
     */
    canInstall() {
        return !this.isStandalone && (this.deferredPrompt !== null || this.isIOS);
    }

    /**
     * Get install instructions for current platform
     */
    getInstallInstructions() {
        if (this.isIOS) {
            return 'iOS: Tap Share button → Add to Home Screen';
        }
        if (this.deferredPrompt) {
            return 'Chrome/Edge: Click Install button';
        }
        return 'Use your browser\'s menu to install';
    }
}

// Initialize install prompt when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.installPrompt = new InstallPrompt();
    });
} else {
    window.installPrompt = new InstallPrompt();
}

// Export for external use
window.InstallPrompt = InstallPrompt;
