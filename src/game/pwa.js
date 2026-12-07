import { registerSW } from 'virtual:pwa-register';

export function initPwa() {
  // Register offline service worker with automatic updates
  registerSW({ immediate: true });

  const installBtn = document.getElementById('btn-install');
  const iosModal = document.getElementById('ios-install-modal');
  const iosCloseBtn = document.getElementById('btn-ios-close');
  const offlineBadge = document.getElementById('offline-badge');

  // Offline status indicator
  const syncOnline = () => {
    if (!offlineBadge) return;
    offlineBadge.classList.toggle('is-visible', !navigator.onLine);
  };
  syncOnline();
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);

  // Detect standalone (already launched from Home Screen)
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean(window.navigator.standalone);

  if (isStandalone || !installBtn) {
    return;
  }

  // Detect iPhone / iPad Safari (including iPadOS 13+ desktop user agent)
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  let deferredPrompt = null;

  const updateInstallVisibility = () => {
    const canShow = Boolean(deferredPrompt) || isIOS;
    installBtn.classList.toggle('is-visible', canShow);
  };

  updateInstallVisibility();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installBtn.classList.remove('is-visible');
    if (iosModal) iosModal.classList.remove('is-open');
  });

  installBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        deferredPrompt = null;
        installBtn.classList.remove('is-visible');
      }
      return;
    }
    if (isIOS && iosModal) {
      iosModal.classList.add('is-open');
    }
  });

  const iosDoneBtn = document.getElementById('btn-ios-done');
  const closeIosModal = (e) => {
    e.stopPropagation();
    if (iosModal) iosModal.classList.remove('is-open');
  };

  if (iosModal) {
    if (iosCloseBtn) iosCloseBtn.addEventListener('click', closeIosModal);
    if (iosDoneBtn) iosDoneBtn.addEventListener('click', closeIosModal);
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) {
        iosModal.classList.remove('is-open');
      }
    });
  }
}
