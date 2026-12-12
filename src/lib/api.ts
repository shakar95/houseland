import { getAccessToken } from './supabase';
import { clearAuthTokenCache, getCachedAuthToken, setCachedAuthToken } from './authTokenCache';

import { Capacitor } from '@capacitor/core';

export const FALLBACK_API_URL = 'https://api.houseland.app';

const rawEnvApiUrl = (import.meta.env.VITE_API_URL || '').trim();
const isBadNativeUrl =
  !rawEnvApiUrl ||
  /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(rawEnvApiUrl) ||
  /onrender\.com/i.test(rawEnvApiUrl);

export const BASE = (
  Capacitor.isNativePlatform()
    ? isBadNativeUrl
      ? FALLBACK_API_URL
      : rawEnvApiUrl
    : rawEnvApiUrl
).replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${cleanPath}`;
}

async function authHeader(): Promise<HeadersInit> {
  const cached = getCachedAuthToken();
  if (cached) {
    return { Authorization: `Bearer ${cached}` };
  }
  const token = await getAccessToken();
  setCachedAuthToken(token);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export { clearAuthTokenCache };

type RequestOptions = RequestInit & { auth?: boolean; cacheMs?: number };

const memCache = new Map<string, { data: unknown; expires: number }>();

/** Drop client-side GET caches (e.g. after creating a property so home updates immediately). */
export function clearApiCache(pathPrefix?: string) {
  if (!pathPrefix) {
    memCache.clear();
    return;
  }
  for (const key of memCache.keys()) {
    if (key.startsWith(pathPrefix)) memCache.delete(key);
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, cacheMs = 0, ...fetchOptions } = options;
  
  const isGet = !fetchOptions.method || fetchOptions.method === 'GET';
  const cacheKey = isGet ? path : null;

  if (cacheMs > 0 && cacheKey) {
    const cached = memCache.get(cacheKey);
    if (cached && Date.now() < cached.expires) {
      return cached.data as T;
    }
  }

  const headers: HeadersInit = {
    ...(fetchOptions.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(auth ? await authHeader() : {}),
    ...fetchOptions.headers,
  };
  const url = `${BASE}${path}`;
  let res: Response;
  try {
    res = await fetch(url, { ...fetchOptions, headers });
  } catch (err) {
    if (!isGet) throw err;
    await new Promise((r) => setTimeout(r, 700));
    res = await fetch(url, { ...fetchOptions, headers });
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  const data = await res.json();
  
  if (cacheMs > 0 && cacheKey) {
    memCache.set(cacheKey, { data, expires: Date.now() + cacheMs });
  }
  
  return data;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, options),
  post: <T>(path: string, body: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};
