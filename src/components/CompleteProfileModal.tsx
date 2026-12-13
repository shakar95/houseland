import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Phone, User, LogOut, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { signOut } from '@/lib/supabase';
import type { Profile } from '@/types';

export function CompleteProfileModal({
  forceOpen,
  onClose,
}: {
  forceOpen?: boolean;
  onClose?: () => void;
}) {
  const { profile, refreshProfile, setProfileState } = useAuth();
  const { tr } = useLanguage();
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
      setError(tr('تکایە ناوی تەواوت بنووسە.', 'يرجى كتابة اسمك الكامل.', 'Please enter your full name.'));
      return;
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setError(
        tr(
          'تکایە ژمارە تەلەفۆنێکی دروست بنووسە (بۆ نموونە: 07701234567).',
          'يرجى إدخال رقم هاتف صحيح (مثال: 07701234567).',
          'Please enter a valid phone number (e.g. 07701234567).'
        )
      );
      return;
    }

    setSaving(true);
    try {
      const updated = await api.put<Profile>('/api/me/profile', {
        fullName: trimmedName,
        phone: trimmedPhone,
      });
      if (updated) {
        setProfileState(updated);
      }
      void refreshProfile();
      onClose?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('هەڵەیەک ڕوویدا، دووبارە هەوڵبدەرەوە.', 'حدث خطأ، يرجى المحاولة مرة أخرى.', 'An error occurred, please try again.')
      );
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
                {isMandatory
                  ? tr('تەواوکردنی زانیاری ئەکاونت', 'إكمال بيانات الحساب', 'Complete Account Details')
                  : tr('دەستکاریکردنی زانیاری ئەکاونت', 'تعديل بيانات الحساب', 'Edit Account Details')}
              </h2>
              <p className="mt-0.5 text-xs text-royal-300">
                {tr(
                  'دەتوانیت ناوەکەت بگۆڕیت و پێویستە ژمارە تەلەفۆنەکەت دابنێیت.',
                  'يمكنك تعديل اسمك ويجب إدخال رقم هاتفك.',
                  'You can update your name and must provide your phone number.'
                )}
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
              {tr('ناوی تەواو', 'الاسم الكامل', 'Full Name')} <span className="text-gold-400">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-400" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={tr('ناو و نازناوت بنووسە', 'اكتب اسمك الكامل', 'Enter your full name')}
                className="input-luxury !ps-10 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-royal-200">
              {tr('ژمارەی مۆبایل', 'رقم الهاتف', 'Phone Number')} <span className="text-red-400">*</span>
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
            {saving
              ? tr('پاشەکەوت دەکرێت...', 'جارٍ الحفظ...', 'Saving...')
              : tr('پاشەکەوتکردن و بەردەوامبوون', 'حفظ ومتابعة', 'Save & Continue')}
          </button>

          {isMandatory && (
            <button
              type="button"
              onClick={() => signOut()}
              className="mx-auto flex items-center gap-1.5 pt-1 text-xs font-medium text-royal-400 hover:text-red-300 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{tr('چوونەدەرەوە لەم ئەکاونتە', 'تسجيل الخروج من هذا الحساب', 'Sign out of this account')}</span>
            </button>
          )}
        </form>
      </div>
    </div>,
    document.body,
  );
}
