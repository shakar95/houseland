import { Capacitor, registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { Network } from '@capacitor/network';
import { supabase, supabaseConfigured } from './supabase';
import { setCachedAuthToken } from './authTokenCache';
import { isBackEdgeTouch, isDeviceRtl, setNativeDeviceLocale } from './deviceDirection';

const NativeAppleAuth = registerPlugin<{
  getDeviceLocale(): Promise<{ language?: string; isRtl?: boolean }>;
}>('NativeAppleAuth');

export type NativeRouterNavigator = {
  goBack: () => void;
  goHome: () => void;
};

let routerNavigator: NativeRouterNavigator | null = null;
let globalOnNavigateBack: (() => boolean) | undefined;

export function setNativeRouterNavigator(nav: NativeRouterNavigator | null) {
  routerNavigator = nav;
}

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

function getVisibleOverlays(): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  return Array.from(document.querySelectorAll<HTMLElement>(OVERLAY_SELECTORS)).filter((el) => {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (parseFloat(style.opacity || '1') <= 0.05) return false;
    if (style.pointerEvents === 'none') return false;
    return el.offsetParent !== null || style.position === 'fixed';
  });
}

export function hasOpenOverlay(): boolean {
  return getVisibleOverlays().length > 0;
}

/** Try to close any visible modal, menu, sheet, lightbox, or dropdown in the DOM. */
function tryCloseOpenOverlay(): boolean {
  if (typeof document === 'undefined') return false;

  // 1. Exit fullscreen media (e.g. fullscreen video player)
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
    return true;
  }

  // 2. Check for any mounted & truly visible overlay/dialog/menu/dropdown
  const overlays = getVisibleOverlays();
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
let lastBackActionAt = 0;
let toastEl: HTMLDivElement | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function isHomePath(): boolean {
  if (typeof window === 'undefined') return true;
  return window.location.pathname === '/' || window.location.pathname === '/listings';
}

export function performAppBack(opts?: {
  canGoBack?: boolean;
  allowExitOnHome?: boolean;
}): boolean {
  const now = Date.now();
  if (now - lastBackActionAt < 350) {
    return false;
  }
  lastBackActionAt = now;

  // a) Registered component handlers (LIFO)
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    if (backHandlers[i]()) return true;
  }

  // b) Optional global interceptor
  if (globalOnNavigateBack && globalOnNavigateBack()) {
    return true;
  }

  // c) Close any open modal, lightbox, filter sheet, menu, or dropdown
  if (tryCloseOpenOverlay()) {
    return true;
  }

  // d) Navigate back within app history
  if (!isHomePath()) {
    const historyIdx =
      typeof window.history.state?.idx === 'number' ? window.history.state.idx : null;
    const hasSpaHistory =
      historyIdx !== null ? historyIdx > 0 : Boolean(opts?.canGoBack && window.history.length > 1);

    if (routerNavigator) {
      if (hasSpaHistory) {
        routerNavigator.goBack();
      } else {
        routerNavigator.goHome();
      }
      return true;
    }

    if (hasSpaHistory) {
      window.history.back();
    } else {
      window.location.assign('/');
    }
    return true;
  }

  // e) On home screen: double-back within 2 seconds to exit
  if (opts?.allowExitOnHome) {
    if (now - lastExitPromptAt < 2000) {
      CapApp.exitApp();
    } else {
      lastExitPromptAt = now;
      void nativeHaptics.light();
      showExitToast();
    }
  }
  return false;
}

async function syncNativeDeviceLocale() {
  if (!isNative) return;
  try {
    if (platform === 'ios') {
      const res = await NativeAppleAuth.getDeviceLocale();
      if (res && (typeof res.isRtl === 'boolean' || res.language)) {
        setNativeDeviceLocale(res.language, res.isRtl);
      }
      return;
    }
    if (platform === 'android') {
      const res = await CapApp.getAppLanguage();
      if (res?.value) {
        setNativeDeviceLocale(res.value);
      }
    }
  } catch (err) {
    console.warn('[Native] syncNativeDeviceLocale error:', err);
  }
}

let edgeGestureInstalled = false;

function installEdgeSwipeBackGesture() {
  if (!isNative || edgeGestureInstalled || typeof window === 'undefined') return;
  edgeGestureInstalled = true;

  const THRESHOLD_PX = 68;
  const FLICK_MS = 280;
  const FLICK_MIN_PX = 36;

  let tracking = false;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let activeRtl = false;
  let horizontalLocked = false;
  let crossedThreshold = false;
  let indicatorEl: HTMLDivElement | null = null;

  const ensureIndicator = (rtlEdge: boolean) => {
    if (!indicatorEl) {
      indicatorEl = document.createElement('div');
      indicatorEl.setAttribute('aria-hidden', 'true');
      indicatorEl.style.cssText = [
        'position:fixed',
        'top:50%',
        'width:42px',
        'height:42px',
        'border-radius:9999px',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'background:rgba(10,22,52,0.92)',
        'color:#f5d576',
        'border:1px solid rgba(212,160,23,0.45)',
        'box-shadow:0 8px 24px rgba(0,0,0,0.45)',
        'pointer-events:none',
        'z-index:99998',
        'opacity:0',
        'transition:opacity 0.12s ease, background 0.12s ease, color 0.12s ease',
      ].join(';');
      document.body.appendChild(indicatorEl);
    }
    indicatorEl.style.left = rtlEdge ? 'auto' : '10px';
    indicatorEl.style.right = rtlEdge ? '10px' : 'auto';
    indicatorEl.innerHTML = rtlEdge
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';
    return indicatorEl;
  };

  const hideIndicator = () => {
    if (indicatorEl) {
      indicatorEl.style.opacity = '0';
      indicatorEl.style.transform = 'translate3d(0,-50%,0) scale(0.8)';
    }
  };

  const reset = () => {
    tracking = false;
    horizontalLocked = false;
    crossedThreshold = false;
    hideIndicator();
  };

  window.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        reset();
        return;
      }
      const canHandleBack =
        !isHomePath() ||
        hasOpenOverlay() ||
        backHandlers.length > 0 ||
        Boolean(document.fullscreenElement);
      if (!canHandleBack) {
        tracking = false;
        return;
      }

      const touch = e.touches[0];
      if (!isBackEdgeTouch(touch.clientX)) {
        tracking = false;
        return;
      }

      tracking = true;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = Date.now();
      activeRtl = isDeviceRtl();
      horizontalLocked = false;
      crossedThreshold = false;
    },
    { passive: true },
  );

  window.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const progress = activeRtl ? -dx : dx;

      if (!horizontalLocked) {
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          reset();
          return;
        }
        if (progress > 12 && Math.abs(dx) > Math.abs(dy)) {
          horizontalLocked = true;
        } else {
          return;
        }
      }

      if (progress <= 0) {
        hideIndicator();
        return;
      }

      const el = ensureIndicator(activeRtl);
      const clamped = Math.min(progress, THRESHOLD_PX + 28);
      const ratio = Math.min(clamped / THRESHOLD_PX, 1);
      const shiftX = activeRtl ? -Math.min(progress * 0.35, 28) : Math.min(progress * 0.35, 28);
      el.style.opacity = String(0.35 + ratio * 0.65);
      el.style.transform = `translate3d(${shiftX}px, -50%, 0) scale(${0.85 + ratio * 0.2})`;

      const nowReady = progress >= THRESHOLD_PX;
      if (nowReady && !crossedThreshold) {
        crossedThreshold = true;
        el.style.background = 'rgba(212,160,23,0.96)';
        el.style.color = '#060d1f';
        void nativeHaptics.light();
      } else if (!nowReady && crossedThreshold) {
        crossedThreshold = false;
        el.style.background = 'rgba(10,22,52,0.92)';
        el.style.color = '#f5d576';
      }
    },
    { passive: true },
  );

  window.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      if (!tracking) return;
      const touch = e.changedTouches[0];
      const endX = touch ? touch.clientX : startX;
      const progress = activeRtl ? startX - endX : endX - startX;
      const elapsed = Date.now() - startTime;
      const wasLocked = horizontalLocked;
      reset();

      if (wasLocked && (progress >= THRESHOLD_PX || (elapsed < FLICK_MS && progress >= FLICK_MIN_PX))) {
        performAppBack({ allowExitOnHome: false });
      }
    },
    { passive: true },
  );

  window.addEventListener('touchcancel', reset, { passive: true });
}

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
  globalOnNavigateBack = onNavigateBack;
  if (!isNative || initialized) return;
  initialized = true;

  await syncNativeDeviceLocale();
  installEdgeSwipeBackGesture();

  try {
    await CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void syncNativeDeviceLocale();
      }
    });
  } catch (err) {
    console.warn('[Native] appStateChange listener error:', err);
  }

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
      performAppBack({ canGoBack, allowExitOnHome: true });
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
