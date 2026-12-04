import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Network } from '@capacitor/network';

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

/** Initialize native platform features */
export async function initNativeApp(onNavigateBack?: () => boolean) {
  if (!isNative) return;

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
    // 3. Android Hardware Back Button handling
    CapApp.addListener('backButton', ({ canGoBack }) => {
      // Allow caller to intercept (e.g. close modals or custom back)
      if (onNavigateBack && onNavigateBack()) {
        return;
      }
      if (canGoBack && window.location.pathname !== '/') {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
  } catch (err) {
    console.warn('[Native] BackButton listener error:', err);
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
