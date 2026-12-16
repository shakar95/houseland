import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { clearAuthTokenCache, setCachedAuthToken } from './authTokenCache';

interface NativeGoogleAuthPlugin {
  signIn(options?: { serverClientId?: string }): Promise<{
    idToken: string;
    email?: string;
    displayName?: string;
  }>;
  signOut(): Promise<void>;
  openExternalUrl(options: { url: string }): Promise<void>;
}

const NativeGoogleAuth = registerPlugin<NativeGoogleAuthPlugin>('NativeGoogleAuth');

interface NativeAppleAuthPlugin {
  signIn(): Promise<{
    idToken: string;
    nonce: string;
    email?: string;
    givenName?: string;
    familyName?: string;
  }>;
  startWebAuth(options: { url: string; callbackScheme?: string }): Promise<{ url: string }>;
}

const NativeAppleAuth = registerPlugin<NativeAppleAuthPlugin>('NativeAppleAuth');

async function completeSupabaseCallbackUrl(callbackUrl: string): Promise<boolean> {
  const parsed = new URL(callbackUrl);
  const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const accessToken = hashParams.get('access_token') || parsed.searchParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token') || parsed.searchParams.get('refresh_token');
  const code = parsed.searchParams.get('code');

  if (accessToken && refreshToken) {
    clearAuthTokenCache();
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) throw error;
    setCachedAuthToken(data.session?.access_token ?? accessToken);
    return true;
  }
  if (code) {
    clearAuthTokenCache();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    setCachedAuthToken(data.session?.access_token ?? null);
    return true;
  }
  return false;
}

async function openNativeOAuthUrl(url: string) {
  if (Capacitor.getPlatform() === 'android') {
    await NativeGoogleAuth.openExternalUrl({ url });
    return;
  }
  window.open(url, '_system');
}

function notifyAuthLoading(active: boolean) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('houseland:auth-loading', { detail: active }));
  }
}

// Google Cloud Project 93973793216:
// - Web Client ID (used as serverClientId to mint ID token for Supabase GoTrue)
// - Android Client ID: 93973793216-ajl4tejo3j6vqhoji4c56lq40t3dtgdm.apps.googleusercontent.com
export const GOOGLE_WEB_CLIENT_ID =
  '93973793216-5e8m441difv3141tj42dlko7qr49oumo.apps.googleusercontent.com';
export const GOOGLE_ANDROID_CLIENT_ID =
  '93973793216-ajl4tejo3j6vqhoji4c56lq40t3dtgdm.apps.googleusercontent.com';

export const FALLBACK_SUPABASE_URL = 'https://supabase.houseland.app';
export const FALLBACK_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk2MzgzMzQ1LCJleHAiOjE5NTQwNjMzNDV9.mR8mjTuiqbNB6zIWcvgf3i3LuJEJpWvfdBSBcuTBU4E';

const url = (import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL).trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY).trim();

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient = supabaseConfigured
  ? createClient(url, anonKey)
  : (null as unknown as SupabaseClient);

const NATIVE_OAUTH_REDIRECT = 'com.houseland.app://auth/callback';

export const isAppleSignInSupported = Capacitor.getPlatform() !== 'android';

export async function signInWithGoogle() {
  if (!supabaseConfigured) {
    alert('Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
    return;
  }

  // Android Native Google Sign-In sheet (Play Services -> Supabase signInWithIdToken)
  if (Capacitor.getPlatform() === 'android') {
    try {
      const result = await NativeGoogleAuth.signIn({
        serverClientId: GOOGLE_WEB_CLIENT_ID,
      });
      if (result?.idToken) {
        notifyAuthLoading(true);
        try {
          clearAuthTokenCache();
          const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: result.idToken,
          });
          if (error) throw error;
          setCachedAuthToken(data.session?.access_token ?? null);
          return;
        } catch (tokenErr) {
          notifyAuthLoading(false);
          throw tokenErr;
        }
      }
    } catch (err: any) {
      notifyAuthLoading(false);
      const errCode = String(err?.code || '');
      // Do not launch fallback if user deliberately closed/cancelled the native account picker
      if (errCode === 'CANCELED' || errCode === '12501' || errCode === '16') {
        return;
      }
      // Seamlessly fall back to in-app Chrome Custom Tabs OAuth (e.g. if Play App Signing key rotation rejects Credential Manager)
      console.warn('[Auth] Native Google Sign-In unavailable, falling back to in-app Custom Tabs OAuth:', errCode, err?.message || err);
    }
  }

  if (Capacitor.isNativePlatform()) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: NATIVE_OAUTH_REDIRECT,
        skipBrowserRedirect: true,
      },
    });
    if (error) throw error;
    if (data?.url) {
      // On iOS, use in-app ASWebAuthenticationSession sheet instead of jumping out to Safari/Chrome
      if (Capacitor.getPlatform() === 'ios') {
        try {
          const authRes = await NativeAppleAuth.startWebAuth({
            url: data.url,
            callbackScheme: 'com.houseland.app',
          });
          if (authRes?.url) {
            notifyAuthLoading(true);
            try {
              await completeSupabaseCallbackUrl(authRes.url);
            } finally {
              notifyAuthLoading(false);
            }
          }
          return;
        } catch (iosErr: any) {
          const errCode = String(iosErr?.code || '');
          if (errCode === 'CANCELED') return;
          console.warn('[Auth] iOS ASWebAuthenticationSession failed, falling back to system browser:', iosErr);
        }
      }
      await openNativeOAuthUrl(data.url);
    }
    return;
  }
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
}

export async function signInWithApple() {
  if (!supabaseConfigured) {
    alert('Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
    return;
  }

  // iOS Native Sign in with Apple sheet -> Supabase signInWithIdToken
  if (Capacitor.getPlatform() === 'ios') {
    try {
      const result = await NativeAppleAuth.signIn();
      if (result?.idToken) {
        notifyAuthLoading(true);
        try {
          clearAuthTokenCache();
          const { data, error } = await supabase.auth.signInWithIdToken({
            provider: 'apple',
            token: result.idToken,
            nonce: result.nonce,
          });
          if (error) throw error;
          setCachedAuthToken(data.session?.access_token ?? null);
          if (result.givenName || result.familyName) {
            const fullName = [result.givenName, result.familyName].filter(Boolean).join(' ').trim();
            if (fullName) {
              await supabase.auth.updateUser({ data: { full_name: fullName } }).catch(() => {});
            }
          }
          return;
        } catch (tokenErr) {
          notifyAuthLoading(false);
          throw tokenErr;
        }
      }
    } catch (err: any) {
      notifyAuthLoading(false);
      const code = String(err?.code || err?.message || '');
      if (code.includes('CANCELED') || code.includes('1001') || code.includes('canceled')) {
        return;
      }
      throw err;
    }
  }

  if (Capacitor.isNativePlatform()) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: NATIVE_OAUTH_REDIRECT,
        skipBrowserRedirect: true,
      },
    });
    if (error) throw error;
    if (data?.url) {
      await openNativeOAuthUrl(data.url);
    }
    return;
  }
  await supabase.auth.signInWithOAuth({
    provider: 'apple',
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
}

export const SALES_EMAIL_DOMAIN = 'houseland.iq';

export function resolveLoginEmail(identifier: string): string {
  const clean = identifier.trim().toLowerCase().replace(/^@+/, '');
  return clean.includes('@') ? clean : `${clean}@${SALES_EMAIL_DOMAIN}`;
}

export async function signInWithPassword(identifier: string, password: string) {
  if (!supabaseConfigured) throw new Error('Supabase not configured');
  clearAuthTokenCache();
  const email = resolveLoginEmail(identifier);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  setCachedAuthToken(data.session?.access_token ?? null);
  return data;
}

export async function signUpWithPassword(email: string, password: string, fullName?: string) {
  if (!supabaseConfigured) throw new Error('Supabase not configured');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName ?? email.split('@')[0] },
    },
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  if (Capacitor.getPlatform() === 'android') {
    await NativeGoogleAuth.signOut().catch(() => {});
  }
  if (supabaseConfigured) await supabase.auth.signOut();
  clearAuthTokenCache();
}

export async function getAccessToken(): Promise<string | null> {
  if (!supabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
