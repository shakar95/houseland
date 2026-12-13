import { useEffect, useState } from 'react';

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

/**
 * Determine whether the user's device/OS language is right-to-left (independent of app language).
 */
export function isDeviceRtl(): boolean {
  if (typeof navigator === 'undefined') return false;
  const rawLocale = navigator.languages?.[0] || navigator.language;
  if (!rawLocale) return false;

  const parts = rawLocale.toLowerCase().split(/[-_]/).filter(Boolean);
  const lang = parts[0];
  if (!lang) return false;

  // Explicit 4-letter ISO 15924 script subtag overrides primary language
  const script = parts.find((p) => p.length === 4 && /^[a-z]{4}$/.test(p));
  if (script) {
    if (RTL_SCRIPTS.has(script)) return true;
    return false;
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

/**
 * React hook returning true when the device language uses RTL layout direction.
 */
export function useDeviceRtl(): boolean {
  const [deviceRtl, setDeviceRtl] = useState<boolean>(() => isDeviceRtl());

  useEffect(() => {
    const onChange = () => setDeviceRtl(isDeviceRtl());
    window.addEventListener('languagechange', onChange);
    return () => window.removeEventListener('languagechange', onChange);
  }, []);

  return deviceRtl;
}
