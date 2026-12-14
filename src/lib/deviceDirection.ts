import { useEffect, useState } from 'react';

declare global {
  interface Window {
    __HOUSELAND_DEVICE_LOCALE__?: { language?: string; isRtl?: boolean };
  }
}

const RTL_LANGS = new Set([
  'ar',
  'ckb',
  'fa',
  'he',
  'iw',
  'ur',
  'ps',
  'sd',
  'ug',
  'yi',
  'dv',
  'syr',
  'arc',
]);

const RTL_SCRIPTS = new Set(['arab', 'hebr', 'syrc', 'thaa', 'nkoo', 'adlm']);
const DEVICE_LOCALE_EVENT = 'houseland:device-locale-change';

export const BACK_EDGE_ZONE_PX = 32;

let nativeOverride: { language?: string; isRtl: boolean } | null = null;

export function isLocaleStringRtl(rawLocale?: string | null): boolean {
  if (!rawLocale) return false;

  const parts = rawLocale.toLowerCase().split(/[-_]/).filter(Boolean);
  const lang = parts[0];
  if (!lang) return false;

  // Explicit 4-letter ISO 15924 script subtag overrides primary language
  const script = parts.find((p) => p.length === 4 && /^[a-z]{4}$/.test(p));
  if (script) {
    return RTL_SCRIPTS.has(script);
  }

  if (RTL_LANGS.has(lang)) return true;

  if (lang === 'ku') {
    const region = parts.find((p) => p.length === 2 && /^[a-z]{2}$/.test(p));
    return region !== 'tr';
  }

  try {
    const loc = new Intl.Locale(rawLocale) as Intl.Locale & {
      getTextInfo?: () => { direction?: string };
      textInfo?: { direction?: string };
    };
    const dir = loc.getTextInfo?.()?.direction ?? loc.textInfo?.direction;
    if (dir === 'rtl') return true;
  } catch {
    /* ignore */
  }

  return false;
}

export function setNativeDeviceLocale(language?: string | null, isRtlOverride?: boolean) {
  const isRtl =
    typeof isRtlOverride === 'boolean' ? isRtlOverride : isLocaleStringRtl(language);
  nativeOverride = {
    language: language || undefined,
    isRtl,
  };
  if (typeof window !== 'undefined') {
    window.__HOUSELAND_DEVICE_LOCALE__ = { ...nativeOverride };
    window.dispatchEvent(new Event(DEVICE_LOCALE_EVENT));
  }
}

/**
 * Determine whether the user's device/OS language is right-to-left (independent of app language).
 */
export function isDeviceRtl(): boolean {
  if (nativeOverride) return nativeOverride.isRtl;
  if (typeof window !== 'undefined') {
    const injected = window.__HOUSELAND_DEVICE_LOCALE__;
    if (typeof injected?.isRtl === 'boolean') return injected.isRtl;
    if (injected?.language) return isLocaleStringRtl(injected.language);
  }
  if (typeof navigator === 'undefined') return false;
  const rawLocale = navigator.languages?.[0] || navigator.language;
  return isLocaleStringRtl(rawLocale);
}

/**
 * True if a horizontal touch at `clientX` starts within the OS back-gesture edge zone
 * (right edge on RTL devices, left edge on LTR devices).
 */
export function isBackEdgeTouch(clientX: number, viewportWidth?: number): boolean {
  const width = viewportWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 0);
  if (width <= 0) return false;
  return isDeviceRtl() ? clientX >= width - BACK_EDGE_ZONE_PX : clientX <= BACK_EDGE_ZONE_PX;
}

/**
 * React hook returning true when the device language uses RTL layout direction.
 */
export function useDeviceRtl(): boolean {
  const [deviceRtl, setDeviceRtl] = useState<boolean>(() => isDeviceRtl());

  useEffect(() => {
    const onChange = () => setDeviceRtl(isDeviceRtl());
    window.addEventListener('languagechange', onChange);
    window.addEventListener(DEVICE_LOCALE_EVENT, onChange);
    return () => {
      window.removeEventListener('languagechange', onChange);
      window.removeEventListener(DEVICE_LOCALE_EVENT, onChange);
    };
  }, []);

  return deviceRtl;
}
