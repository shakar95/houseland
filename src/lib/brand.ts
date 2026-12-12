import { Capacitor } from '@capacitor/core';

export const APP_NAME = 'Houseland Real Estate';
export const PRODUCTION_SITE_ORIGIN = 'https://houseland.app';

/**
 * Public-facing website origin for share links, WhatsApp messages, and copied URLs.
 * Always returns https://houseland.app inside Capacitor native apps (where WebView origin is https://localhost)
 * or on localhost/local dev hosts.
 */
export function getPublicSiteOrigin(): string {
  if (Capacitor.isNativePlatform()) return PRODUCTION_SITE_ORIGIN;
  if (typeof window === 'undefined') return PRODUCTION_SITE_ORIGIN;
  const { protocol, hostname, origin } = window.location;
  const isLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.local');
  const isHttp = protocol === 'https:' || protocol === 'http:';
  if (!isHttp || isLocalHost) return PRODUCTION_SITE_ORIGIN;
  return origin;
}
