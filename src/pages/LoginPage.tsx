import { useState, type FormEvent } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { User, Lock, LogIn, Wrench, Loader2 } from 'lucide-react';
import { getAccessToken, isAppleSignInSupported, signInWithApple, signInWithGoogle, signInWithPassword } from '@/lib/supabase';
import { getAuthErrorKey, getAuthErrorRaw } from '@/lib/authErrors';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

const isDev = import.meta.env.DEV;

export function LoginPage() {
  const { t, tr } = useLanguage();
  const { profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(isDev ? 'admin@houseland.iq' : '');
  const [password, setPassword] = useState(isDev ? 'HouselandAdmin2026!' : '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'apple' | null>(null);

  if (!loading && profile) {
    return <Navigate to="/" replace />;
  }

  const handleSetupTestUsers = async () => {
    setError('');
    setSuccess('');
    setSettingUp(true);
    try {
      await api.post<{ ok: boolean }>('/api/dev/ensure-test-users', {});
      setSuccess(t.auth.setupSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg.includes('SERVICE_ROLE') ? t.auth.noServiceKey : `${t.auth.setupFailed}: ${msg}`);
    } finally {
      setSettingUp(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await signInWithPassword(email.trim(), password);
      await refreshProfile();
      navigate('/');
    } catch (err) {
      const key = getAuthErrorKey(err);
      if (key === 'notInAuth') setError(t.auth.notInAuth);
      else if (key === 'checkEmail') setError(t.auth.checkEmail);
      else if (key === 'invalidCredentials') setError(t.auth.invalidCredentials);
      else setError(getAuthErrorRaw(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-page flex min-h-[60vh] flex-col justify-center py-8">
      <h1 className="text-center text-2xl font-bold text-gold-400">{t.auth.loginTitle}</h1>
      <p className="mt-2 text-center text-sm text-royal-400">{t.auth.loginSubtitle}</p>

      {isDev && (
        <div className="mt-6 rounded-xl border border-gold-500/30 bg-gold-500/10 p-4">
          <p className="text-xs text-gold-200">{t.auth.setupHint}</p>
          <button
            type="button"
            onClick={handleSetupTestUsers}
            disabled={settingUp}
            className="btn-outline-gold mt-3 w-full text-sm"
          >
            <Wrench className="h-4 w-4" />
            {settingUp ? t.common.loading : t.auth.setupButton}
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label className="filter-label">{t.auth.email}</label>
          <div className="relative">
            <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
            <input
              type="text"
              required
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="karwan / admin@houseland.iq"
              className="input-app !ps-10 dir-ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="filter-label">{t.auth.password}</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
            <input
              type="password"
              required
              autoComplete="current-password"
              className="input-app !ps-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        {error && <p className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</p>}
        {success && <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">{success}</p>}

        <button type="submit" disabled={submitting} className="btn-gold w-full">
          <LogIn className="h-4 w-4" />
          {submitting ? t.common.loading : t.auth.loginButton}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-royal-800" />
        <span className="text-xs text-royal-500">
          {isAppleSignInSupported ? t.auth.orGoogle : tr('یان بە گووگڵ', 'أو بواسطة جوجل', 'Or with Google')}
        </span>
        <div className="h-px flex-1 bg-royal-800" />
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={oauthLoading !== null || submitting}
          onClick={async () => {
            setError('');
            setOauthLoading('google');
            try {
              await signInWithGoogle();
              const token = await getAccessToken();
              if (token) {
                await refreshProfile();
                navigate('/');
              }
            } catch (err) {
              setError(getAuthErrorRaw(err));
            } finally {
              setOauthLoading(null);
            }
          }}
          className="btn-outline-gold w-full disabled:opacity-60"
        >
          {oauthLoading === 'google' && <Loader2 className="h-4 w-4 animate-spin" />}
          {t.submit.continueGoogle}
        </button>
        {isAppleSignInSupported && (
          <button
            type="button"
            disabled={oauthLoading !== null || submitting}
            onClick={async () => {
              setError('');
              setOauthLoading('apple');
              try {
                await signInWithApple();
                const token = await getAccessToken();
                if (token) {
                  await refreshProfile();
                  navigate('/');
                }
              } catch (err) {
                setError(getAuthErrorRaw(err));
              } finally {
                setOauthLoading(null);
              }
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-black px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-neutral-900 active:scale-[0.98] disabled:opacity-60"
          >
            {oauthLoading === 'apple' ? (
              <Loader2 className="h-4 w-4 animate-spin text-white" />
            ) : (
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </svg>
            )}
            {t.submit.continueApple}
          </button>
        )}
      </div>
    </div>
  );
}
