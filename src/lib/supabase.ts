import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clearAuthTokenCache, setCachedAuthToken } from './authTokenCache';

export const FALLBACK_SUPABASE_URL = 'https://supabase.houseland.app';
export const FALLBACK_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk2MzgzMzQ1LCJleHAiOjE5NTQwNjMzNDV9.mR8mjTuiqbNB6zIWcvgf3i3LuJEJpWvfdBSBcuTBU4E';

const url = (import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL).trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY).trim();

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient = supabaseConfigured
  ? createClient(url, anonKey)
  : (null as unknown as SupabaseClient);

export async function signInWithGoogle() {
  if (!supabaseConfigured) {
    alert('Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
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
  if (supabaseConfigured) await supabase.auth.signOut();
  clearAuthTokenCache();
}

export async function getAccessToken(): Promise<string | null> {
  if (!supabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
