import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Phone, User, ShieldCheck, LogOut, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { signOut } from '@/lib/supabase';

export function CompleteProfileModal({
  forceOpen,
  onClose,
}: {
  forceOpen?: boolean;
  onClose?: () => void;
}) {
  const { profile, refreshProfile } = useAuth();
  const isMandatory = Boolean(profile?.needsProfileCompletion);
  const open = Boolean(profile && (isMandatory || forceOpen));

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || profile.phoneNumber || '');
      setError('');
    }
  }, [open, profile]);

  if (!open || !profile) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError('تکایە ناوی تەواوت بنووسە.');
      return;
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setError('تکایە ژمارە تەلەفۆنێکی دروست بنووسە (بۆ نموونە: 07701234567).');
      return;
    }

    setSaving(true);
    try {
      await api.put('/api/me/profile', {
        fullName: trimmedName,
        phone: trimmedPhone,
      });
      await refreshProfile();
      onClose?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'هەڵەیەک ڕوویدا، دووبارە هەوڵبدەرەوە.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="modal-safe-overlay"
      onClick={!isMandatory && onClose ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="modal-safe-card w-full max-w-md rounded-3xl border border-gold-500/40 bg-gradient-to-b from-royal-900 to-royal-950 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-royal-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15 text-gold-400">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {isMandatory ? 'تەواوکردنی زانیاری ئەکاونت' : 'دەستکاریکردنی زانیاری ئەکاونت'}
              </h2>
              <p className="mt-0.5 text-xs text-royal-300">
                دەتوانیت ناوەکەت بگۆڕیت و پێویستە ژمارە تەلەفۆنەکەت دابنێیت.
              </p>
            </div>
          </div>

          {!isMandatory && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-royal-700 text-royal-400 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-royal-200">
              ناوی تەواو <span className="text-gold-400">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-400" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="ناو و نازناوت بنووسە"
                className="input-luxury !ps-10 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-royal-200">
              ژمارەی مۆبایل <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-400" />
              <input
                type="tel"
                required
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0770 123 4567"
                className="input-luxury !ps-10 text-sm dir-ltr font-mono"
              />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-[11px] leading-relaxed text-emerald-200/90">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            <span>
              ژمارە تەلەفۆنەکەت بە نهێنی دەمێنێتەوە و تەنها لای ئەدمین و تیمی فرۆشتنی Houseland دەردەکەوێت. موڵکەکانت بە ژمارەی تیمی فرۆشتن بڵاو دەبنەوە.
            </span>
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/15 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="btn-gold w-full py-3 text-sm font-bold disabled:opacity-50"
          >
            {saving ? 'پاشەکەوت دەکرێت...' : 'پاشەکەوتکردن و بەردەوامبوون'}
          </button>

          {isMandatory && (
            <button
              type="button"
              onClick={() => signOut()}
              className="mx-auto flex items-center gap-1.5 pt-1 text-xs font-medium text-royal-400 hover:text-red-300 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>چوونەدەرەوە لەم ئەکاونتە</span>
            </button>
          )}
        </form>
      </div>
    </div>,
    document.body,
  );
}
