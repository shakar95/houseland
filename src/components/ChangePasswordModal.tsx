import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, KeyRound, Lock, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useLanguage } from '@/context/LanguageContext';

type ChangePasswordModalProps = {
  open: boolean;
  onClose: () => void;
};

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setPassword('');
    setConfirm('');
    setError('');
    setSuccess(false);
    setShowPw(false);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (password.length < 6) {
      setError(t.auth.passwordMinLength);
      return;
    }
    if (password !== confirm) {
      setError(t.auth.passwordMismatch);
      return;
    }

    setSaving(true);
    try {
      await api.put('/api/me/password', { password });
      setSuccess(true);
      setPassword('');
      setConfirm('');
      setTimeout(() => {
        handleClose();
      }, 1400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-3xl border border-royal-700 bg-gradient-to-b from-royal-900 to-royal-950 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-royal-800 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-gold-400" />
            <h3 className="font-display text-base font-bold text-white">{t.auth.changePassword}</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-royal-700 text-royal-400 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-royal-300">{t.auth.newPassword}</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                autoFocus
                autoComplete="new-password"
                className="input-app !py-2.5 !ps-10 !pe-10 text-sm dir-ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-royal-400 hover:text-gold-300"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-royal-300">{t.auth.confirmPassword}</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                className="input-app !py-2.5 !ps-10 text-sm dir-ltr"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</p>}
          {success && (
            <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
              {t.auth.passwordChanged}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-royal-700 px-4 py-2 text-xs font-semibold text-royal-300 hover:text-white transition"
            >
              {t.app.closeMenu}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-gold text-xs px-4 py-2 font-bold disabled:opacity-50"
            >
              {saving ? t.common.loading : t.auth.savePassword}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
