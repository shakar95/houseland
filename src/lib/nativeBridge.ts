import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { Network } from '@capacitor/network';
import { supabase, supabaseConfigured } from './supabase';
import { setCachedAuthToken } from './authTokenCache';

export function emitAuthLoading(active: boolean) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('houseland:auth-loading', { detail: active }));
  }
}

/** True when running inside Android or iOS native app */
export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'ios' | 'android' | 'web'

// Mark document immediately to apply native styles / hide scrollbars
if (typeof document !== 'undefined') {
  if (isNative) {
    document.documentElement.classList.add('is-native', `platform-${platform}`);
    if (document.body) {
      document.body.classList.add('is-native');
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        document.body?.classList.add('is-native');
      });
    }
  } else {
    document.documentElement.classList.add('is-web');
  }
}

// LIFO stack of back-button interceptors (modals, drawers, lightboxes, etc.)
type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

export function registerBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const idx = backHandlers.lastIndexOf(handler);
    if (idx !== -1) backHandlers.splice(idx, 1);
  };
}

const OVERLAY_SELECTORS = [
  '.modal-safe-overlay',
  '.modal-safe-overlay--bottom',
  '.filter-sheet-overlay',
  '.app-menu-backdrop',
  '.neighborhood-select-panel',
  '[role="dialog"]',
  '[aria-modal="true"]',
].join(',');

/** Try to close any visible modal, menu, sheet, lightbox, or dropdown in the DOM. */
function tryCloseOpenOverlay(): boolean {
  if (typeof document === 'undefined') return false;

  // 1. Exit fullscreen media (e.g. fullscreen video player)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
    return true;
  }

  // 2. Check for any mounted overlay/dialog/menu/dropdown
  const overlays = Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SELECTORS)).filter(
    (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed'
  );
  if (overlays.length === 0) return false;

  // Dispatch Escape key (handled by SignInModal, AppMenu, FilterPopup, NeighborhoodSelect, etc.)
  const escEvent = new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true,
  });
  document.dispatchEvent(escEvent);
  window.dispatchEvent(escEvent);

  // Fallback: if overlay is still mounted after microtask, click its close button or backdrop
  const topOverlay = overlays[overlays.length - 1];
  queueMicrotask(() => {
    if (!document.body.contains(topOverlay)) return;
    const closeBtn = topOverlay.querySelector<HTMLButtonElement>(
      'button[aria-label="Close"], button[aria-label="داخستن"], button[data-close-modal]'
    );
    if (closeBtn) {
      closeBtn.click();
    } else if (
      topOverlay.classList.contains('modal-safe-overlay') ||
      topOverlay.classList.contains('modal-safe-overlay--bottom') ||
      topOverlay.classList.contains('app-menu-backdrop') ||
      topOverlay.classList.contains('filter-sheet-overlay')
    ) {
      topOverlay.click();
    }
  });

  return true;
}

let lastExitPromptAt = 0;
let toastEl: HTMLDivElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function showExitToast() {
  if (typeof document === 'undefined') return;
  const lang = document.documentElement.lang || 'ku';
  const msg =
    lang === 'en'
      ? 'Press back again to exit'
      : lang === 'ar'
        ? 'اضغط مرة أخرى للخروج'
        : 'دووبارە پەنجە بنێ بۆ دەرچوون';

  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.setAttribute('role', 'status');
    toastEl.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:5.5rem',
      'transform:translateX(-50%)',
      'z-index:99999',
      'background:rgba(10,22,52,0.95)',
      'color:#f5d576',
      'border:1px solid rgba(212,160,23,0.45)',
      'padding:0.6rem 1.25rem',
      'border-radius:9999px',
      'font-size:0.875rem',
      'font-weight:600',
      'box-shadow:0 10px 30px rgba(0,0,0,0.45)',
      'pointer-events:none',
      'transition:opacity 0.2s ease',
      'white-space:nowrap',
    ].join(';');
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toastEl) toastEl.style.opacity = '0';
  }, 1900);
}

let initialized = false;

/** Initialize native platform features */
export async function initNativeApp(onNavigateBack?: () => boolean) {
  if (!isNative || initialized) return;
  initialized = true;

  try {
    // 1. Status Bar styling
    await StatusBar.setStyle({ style: Style.Dark });
    if (platform === 'android') {
      await StatusBar.setBackgroundColor({ color: '#060d1f' });
      await StatusBar.setOverlaysWebView({ overlay: false });
    }
  } catch (err) {
    console.warn('[Native] StatusBar init error:', err);
  }

  try {
    // 2. Hide Splash Screen smoothly once React is ready
    await SplashScreen.hide({ fadeOutDuration: 300 });
  } catch (err) {
    console.warn('[Native] SplashScreen hide error:', err);
  }

  try {
    // 3. Android Hardware Back Button & Edge-Swipe Back Gesture handling
    await CapApp.addListener('backButton', ({ canGoBack }) => {
      // a) Registered component handlers (LIFO)
      for (let i = backHandlers.length - 1; i >= 0; i--) {
        if (backHandlers[i]()) return;
      }

      // b) Optional global interceptor
      if (onNavigateBack && onNavigateBack()) {
        return;
      }

      // c) Close any open modal, lightbox, filter sheet, menu, or dropdown
      if (tryCloseOpenOverlay()) {
        return;
      }

      // d) Navigate back within app history
      const isHome = window.location.pathname === '/' || window.location.pathname === '/listings';
      if (!isHome) {
        if (canGoBack && window.history.length > 1) {
          window.history.back();
        } else {
          window.location.assign('/');
        }
        return;
      }

      // e) On home screen: double-back within 2 seconds to exit
      const now = Date.now();
      if (now - lastExitPromptAt < 2000) {
        CapApp.exitApp();
      } else {
        lastExitPromptAt = now;
        void nativeHaptics.light();
        showExitToast();
      }
    });
  } catch (err) {
    console.warn('[Native] BackButton listener error:', err);
  }

  try {
    // 4. Deep Links & Native OAuth Callback (com.houseland.app://auth/callback & https://houseland.app/...)
    await CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url) return;
      try {
        const parsed = new URL(url);

        // Handle OAuth callback (com.houseland.app://auth/callback#access_token=... or ?code=...)
        if (
          (parsed.protocol === 'com.houseland.app:' && parsed.host === 'auth') ||
          parsed.pathname.includes('/auth/callback')
        ) {
          if (supabaseConfigured) {
            emitAuthLoading(true);
            try {
              const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
              const accessToken = hashParams.get('access_token');
              const refreshToken = hashParams.get('refresh_token');
              const code = parsed.searchParams.get('code');

              if (accessToken && refreshToken) {
                const { data, error } = await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                });
                if (error) throw error;
                setCachedAuthToken(data.session?.access_token ?? accessToken);
                return;
              }
              if (code) {
                const { data, error } = await supabase.auth.exchangeCodeForSession(code);
                if (error) throw error;
                setCachedAuthToken(data.session?.access_token ?? null);
                return;
              }
              emitAuthLoading(false);
            } catch (oauthErr) {
              console.warn('[Native] OAuth callback error:', oauthErr);
              emitAuthLoading(false);
            }
            return;
          }
        }

        // Handle https://houseland.app/... universal/app links inside the app
        if (parsed.hostname === 'houseland.app' || parsed.hostname === 'www.houseland.app') {
          const target = `${parsed.pathname}${parsed.search}${parsed.hash}`;
          if (target && target !== '/') {
            window.location.assign(target);
          }
        }
      } catch (err) {
        console.warn('[Native] appUrlOpen parse error:', err);
      }
    });
  } catch (err) {
    console.warn('[Native] appUrlOpen listener error:', err);
  }

  try {
    // 5. Hide floating bottom navigation cleanly while native software keyboard is open
    await Keyboard.addListener('keyboardWillShow', () => {
      document.documentElement.classList.add('keyboard-open');
    });
    await Keyboard.addListener('keyboardDidShow', () => {
      document.documentElement.classList.add('keyboard-open');
    });
    await Keyboard.addListener('keyboardWillHide', () => {
      document.documentElement.classList.remove('keyboard-open');
    });
    await Keyboard.addListener('keyboardDidHide', () => {
      document.documentElement.classList.remove('keyboard-open');
    });
  } catch (err) {
    console.warn('[Native] Keyboard listener error:', err);
  }
}

/** Crisp Haptic Vibrations for native tactile feel */
export const nativeHaptics = {
  light: async () => {
    if (!isNative) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {}
  },
  medium: async () => {
    if (!isNative) return;
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } catch {}
  },
  success: async () => {
    if (!isNative) return;
    try {
      await Haptics.notification({ type: NotificationType.Success });
    } catch {}
  },
  warning: async () => {
    if (!isNative) return;
    try {
      await Haptics.notification({ type: NotificationType.Warning });
    } catch {}
  },
  error: async () => {
    if (!isNative) return;
    try {
      await Haptics.notification({ type: NotificationType.Error });
    } catch {}
  },
};

/** Listen for online / offline connectivity changes */
export function onNetworkStatusChange(callback: (connected: boolean) => void) {
  if (!isNative) {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  const listenerPromise = Network.addListener('networkStatusChange', (status) => {
    callback(status.connected);
  });

  return () => {
    listenerPromise.then((handle) => handle.remove()).catch(() => {});
  };
}
