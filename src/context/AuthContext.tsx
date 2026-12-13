import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { api, clearApiCache, clearAuthTokenCache } from '@/lib/api';
import { setCachedAuthToken } from '@/lib/authTokenCache';
import { useLanguage } from '@/context/LanguageContext';
import type { Profile } from '@/types';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  signingIn: boolean;
  setSigningIn: (active: boolean) => void;
  refreshProfile: () => Promise<void>;
  setProfileState: (next: Profile | null) => void;
}

const AuthContext = createContext<AuthContextValue>({
  profile: null,
  loading: true,
  signingIn: false,
  setSigningIn: () => {},
  refreshProfile: async () => {},
  setProfileState: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const lastAuthLoadingAtRef = useRef<number>(0);

  const refreshProfile = useCallback(async () => {
    if (inFlightRef.current) {
      return inFlightRef.current;
    }
    const promise = (async () => {
      try {
        clearApiCache('/api/me');
        const me = await api.get<Profile>('/api/me');
        setProfile(me);
      } catch {
        setProfile(null);
      } finally {
        inFlightRef.current = null;
      }
    })();
    inFlightRef.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    const onAuthLoading = (e: Event) => {
      const active = Boolean((e as CustomEvent<boolean>).detail);
      if (active) {
        lastAuthLoadingAtRef.current = Date.now();
      }
      setSigningIn(active);
    };
    window.addEventListener('houseland:auth-loading', onAuthLoading);
    return () => window.removeEventListener('houseland:auth-loading', onAuthLoading);
  }, []);

  useEffect(() => {
    if (!signingIn) return;
    const safetyTimer = setTimeout(() => {
      setSigningIn(false);
    }, 12_000);

    let visTimer: ReturnType<typeof setTimeout> | null = null;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const startedBefore = lastAuthLoadingAtRef.current;
        if (visTimer) clearTimeout(visTimer);
        visTimer = setTimeout(() => {
          if (lastAuthLoadingAtRef.current === startedBefore) {
            setSigningIn(false);
          }
        }, 1800);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearTimeout(safetyTimer);
      if (visTimer) clearTimeout(visTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [signingIn]);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.access_token) {
        setCachedAuthToken(data.session.access_token);
        refreshProfile().finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      // Defer so Supabase can finish persisting the session before we call getSession/API
      queueMicrotask(() => {
        if (session?.access_token) {
          setCachedAuthToken(session.access_token);
          void refreshProfile().finally(() => setSigningIn(false));
        } else {
          clearAuthTokenCache();
          setProfile(null);
          setSigningIn(false);
        }
      });
    });
    return () => sub.subscription.unsubscribe();
  }, [refreshProfile]);

  const signingInLabel =
    lang === 'en' ? 'Signing in...' : lang === 'ar' ? 'جارٍ تسجيل الدخول...' : 'چوونەژوورەوە...';

  return (
    <AuthContext.Provider
      value={{ profile, loading, signingIn, setSigningIn, refreshProfile, setProfileState: setProfile }}
    >
      {children}
      {signingIn &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-royal-950/80 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-gold-500/35 bg-royal-900/95 px-8 py-6 shadow-2xl">
              <Loader2 className="h-8 w-8 animate-spin text-gold-400" />
              <p className="text-sm font-semibold text-white">{signingInLabel}</p>
            </div>
          </div>,
          document.body,
        )}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
