import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Phone,
  Save,
  ShieldAlert,
  Trash2,
  User,
  UserCog,
  X,
} from 'lucide-react';
import { ChangePasswordModal } from '@/components/ChangePasswordModal';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { api } from '@/lib/api';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { uploadStaffAvatar } from '@/lib/uploadPropertyImages';

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function AccountSettingsPage() {
  const { profile, loading: authLoading, refreshProfile } = useAuth();
  const { t, tr } = useLanguage();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [fallbackAvatar, setFallbackAvatar] = useState<string | null>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && !profile) {
      navigate('/login', { replace: true });
    }
  }, [authLoading, profile, navigate]);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setPhone(profile.phone || profile.phoneNumber || '');
    setPhotoUrl(profile.photoUrl ?? null);
  }, [profile]);

  useEffect(() => {
    if (!supabaseConfigured || !profile) {
      setFallbackAvatar(null);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata as Record<string, string> | undefined;
      setFallbackAvatar(meta?.avatar_url ?? meta?.picture ?? null);
    });
  }, [profile]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSaved(false);
    setUploadingPhoto(true);
    try {
      const url = await uploadStaffAvatar(file);
      setPhotoUrl(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('بارکردنی وێنە سەرکەوتوو نەبوو', 'فشل تحميل الصورة', 'Failed to upload photo'),
      );
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved(false);

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError(tr('تکایە ناوی تەواوت بنووسە', 'يرجى إدخال اسمك الكامل', 'Please enter your full name'));
      return;
    }
    if (profile?.role === 'CLIENT' && trimmedPhone.replace(/\D/g, '').length < 7) {
      setError(tr('تکایە ژمارە تەلەفۆنێکی دروست بنووسە', 'يرجى إدخال رقم هاتف صحيح', 'Please enter a valid phone number'));
      return;
    }

    setSaving(true);
    try {
      await api.put('/api/me/profile', {
        fullName: trimmedName,
        phone: trimmedPhone,
        photoUrl: photoUrl ?? null,
      });
      await refreshProfile();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('پاشەکەوتکردن سەرکەوتوو نەبوو', 'فشل الحفظ', 'Failed to save changes'),
      );
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !profile) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-gold-400" />
      </div>
    );
  }

  const effectiveAvatar = photoUrl || fallbackAvatar;

  return (
    <div className="mx-auto max-w-xl px-4 pb-28 pt-5 sm:px-6">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-500/15 text-gold-400 ring-1 ring-gold-500/30">
          <UserCog className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            {tr('ڕێکخستنی هەژمار', 'إعدادات الحساب', 'Account Settings')}
          </h1>
          <p className="text-xs text-royal-400">
            {tr(
              'زانیاری هەژمار، وێنەی پڕۆفایل و ئاسایش',
              'معلومات الحساب وصورة الملف الشخصي والأمان',
              'Manage your profile info, photo, and security',
            )}
          </p>
        </div>
      </div>

      {/* Profile Info & Photo Card */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-royal-800 bg-royal-900/60 p-5 shadow-lg backdrop-blur-sm"
      >
        {/* Avatar picker */}
        <div className="flex flex-col items-center gap-3 pb-5 border-b border-royal-800/80">
          <div className="relative">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-gold-500/40 bg-gradient-to-br from-royal-800 to-royal-950 shadow-lg">
              {effectiveAvatar ? (
                <img
                  src={effectiveAvatar}
                  alt={fullName || profile.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-bold text-gold-300">
                  {getInitials(fullName || profile.fullName || 'U')}
                </span>
              )}
              {uploadingPhoto && (
                <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-royal-950/70">
                  <Loader2 className="h-6 w-6 animate-spin text-gold-400" />
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              aria-label={tr('گۆڕینی وێنە', 'تغيير الصورة', 'Change photo')}
              className="absolute -bottom-2 -end-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-royal-950 shadow-md transition hover:brightness-110 active:scale-95 disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg border border-royal-700 bg-royal-800/70 px-3 py-1.5 text-xs font-medium text-royal-200 transition hover:border-gold-500/40 hover:text-gold-300"
            >
              {uploadingPhoto
                ? tr('بارکردن...', 'جاري التحميل...', 'Uploading...')
                : tr('گۆڕینی وێنەی پڕۆفایل', 'تغيير صورة الملف الشخصي', 'Change profile photo')}
            </button>
            {photoUrl && (
              <button
                type="button"
                onClick={() => setPhotoUrl(null)}
                className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
              >
                <X className="h-3.5 w-3.5" />
                {tr('لابردن', 'إزالة', 'Remove')}
              </button>
            )}
          </div>

          <div className="text-center">
            <p className="text-xs text-royal-400 dir-ltr">{profile.email}</p>
            <span className="mt-1 inline-block rounded-full bg-gold-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-gold-300">
              {profile.role}
            </span>
          </div>
        </div>

        {/* Name & Phone fields */}
        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-royal-300">
              {tr('ناوی تەواو', 'الاسم الكامل', 'Full Name')}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={tr('ناوی خۆت بنووسە', 'أدخل اسمك الكامل', 'Enter your full name')}
                className="input-app !ps-10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-royal-300">
              {tr('ژمارە تەلەفۆن', 'رقم الهاتف', 'Phone Number')}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-500" />
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0770 123 4567"
                className="input-app !ps-10 dir-ltr"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</p>
          )}

          {saved && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {tr('گۆڕانکارییەکان بە سەرکەوتوویی پاشەکەوت کران', 'تم حفظ التغييرات بنجاح', 'Changes saved successfully')}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || uploadingPhoto}
            className="btn-gold w-full justify-center"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving
              ? tr('پاشەکەوتکردن...', 'جاري الحفظ...', 'Saving...')
              : tr('پاشەکەوتکردنی گۆڕانکارییەکان', 'حفظ التغييرات', 'Save Changes')}
          </button>
        </div>
      </form>

      {/* Security Card (Change Password) */}
      <div className="mt-4 rounded-2xl border border-royal-800 bg-royal-900/60 p-5 shadow-lg">
        <h2 className="text-sm font-semibold text-white">
          {tr('ئاسایشی هەژمار', 'أمان الحساب', 'Account Security')}
        </h2>
        <p className="mt-1 text-xs text-royal-400">
          {tr(
            'دەتوانیت وشەی نهێنی هەژمارەکەت لێرەوە بگۆڕیت',
            'يمكنك تغيير كلمة مرور حسابك من هنا',
            'Update your account password anytime',
          )}
        </p>
        <button
          type="button"
          onClick={() => setPwModalOpen(true)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-royal-700 bg-royal-800/70 px-4 py-2.5 text-sm font-medium text-royal-100 transition hover:border-gold-500/40 hover:text-gold-300"
        >
          <KeyRound className="h-4 w-4" />
          {t.auth.changePassword}
        </button>
      </div>

      {/* Danger Zone (Delete Account for CLIENT) */}
      {profile.role === 'CLIENT' && (
        <div className="mt-4 rounded-2xl border border-red-500/25 bg-red-950/20 p-5 shadow-lg">
          <div className="flex items-center gap-2 text-red-400">
            <ShieldAlert className="h-4 w-4" />
            <h2 className="text-sm font-semibold">
              {tr('سڕینەوەی هەژمار', 'حذف الحساب', 'Delete Account')}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-royal-400">
            {tr(
              'سڕینەوەی هەژمار هەمیشەییە و هەموو زانیارییەکانی هەژمارەکەت دەسڕێتەوە.',
              'حذف الحساب نهائي وسيتم حذف جميع بيانات حسابك.',
              'Deleting your account is permanent and removes all associated account data.',
            )}
          </p>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
          >
            <Trash2 className="h-4 w-4" />
            {tr('سڕینەوەی ئەکاونت', 'حذف الحساب', 'Delete Account')}
          </button>
        </div>
      )}

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />
      <DeleteAccountModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} />
    </div>
  );
}
