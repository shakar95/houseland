import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { clearAuthTokenCache } from '@/lib/api';
import { setCachedAuthToken } from '@/lib/authTokenCache';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const { lang } = useLanguage();

  useEffect(() => {
    let settled = false;
    clearAuthTokenCache();

    const finish = (token: string | null) => {
      if (settled) return;
      settled = true;
      setCachedAuthToken(token);
      if (token) {
        void refreshProfile().finally(() => navigate('/', { replace: true }));
      } else {
        navigate('/', { replace: true });
      }
    };

    if (!supabaseConfigured) {
      finish(null);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.access_token) {
        finish(data.session.access_token);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        finish(session.access_token);
      }
    });

    const timer = setTimeout(() => {
      finish(null);
    }, 5000);

    return () => {
      settled = true;
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, [navigate, refreshProfile]);

  const label =
    lang === 'en' ? 'Completing sign in...' : lang === 'ar' ? 'جارٍ إكمال تسجيل الدخول...' : 'چوونەژوورەوە...';

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-gold-500/35 bg-royal-900/80 px-8 py-6 shadow-xl">
        <Loader2 className="h-8 w-8 animate-spin text-gold-400" />
        <p className="text-sm font-semibold text-white">{label}</p>
      </div>
    </div>
  );
}
