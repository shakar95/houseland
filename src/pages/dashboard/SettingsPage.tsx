import { useEffect, useState } from 'react';
import {
  Check,
  Plus,
  Settings,
  Share2,
  Trash2,
  Loader2,
  Building2,
  Info,
} from 'lucide-react';
import { api, clearApiCache } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  SOCIAL_PLATFORMS,
  SocialIcon,
  SocialLinksBar,
  getPlatformLabel,
  getPlatformMeta,
} from '@/components/SocialLinksBar';
import type { AgencySettings, SocialLink, SocialPlatform } from '@/types';

export function SettingsPage() {
  const { profile } = useAuth();
  const { tr, lang } = useLanguage();
  const [form, setForm] = useState<Partial<AgencySettings>>({ socialLinks: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<AgencySettings | null>('/api/agency')
      .then((res) => {
        if (res) {
          setForm({
            ...res,
            socialLinks: Array.isArray(res.socialLinks) ? res.socialLinks : [],
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (profile?.role !== 'ADMIN') {
    return <p className="text-royal-400">{tr('دەسترسی ئەدمین پێویستە.', 'صلاحية المشرف مطلوبة.', 'Admin access is required.')}</p>;
  }

  const socialLinks: SocialLink[] = Array.isArray(form.socialLinks) ? form.socialLinks : [];

  const addSocialLink = (platform: SocialPlatform = 'facebook') => {
    const newItem: SocialLink = {
      id: `social-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      platform,
      label: '',
      url: '',
    };
    setForm((prev) => ({
      ...prev,
      socialLinks: [...(Array.isArray(prev.socialLinks) ? prev.socialLinks : []), newItem],
    }));
  };

  const updateSocialLink = (id: string, patch: Partial<SocialLink>) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks ?? []).map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const removeSocialLink = (id: string) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: (prev.socialLinks ?? []).filter((item) => item.id !== id),
    }));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError('');
    try {
      const cleaned = socialLinks.filter((s) => s.url.trim().length > 0);
      const updated = await api.put<AgencySettings>('/api/agency', {
        ...form,
        socialLinks: cleaned,
      });
      clearApiCache('/api/agency');
      setForm({
        ...updated,
        socialLinks: Array.isArray(updated.socialLinks) ? updated.socialLinks : [],
      });
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('پاشەکەوتکردن سەرکەوتوو نەبوو', 'فشل الحفظ', 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/15 text-gold-400">
          <Settings className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-gold-400">{tr('ڕێکخستنەکانی نووسینگە', 'إعدادات المكتب', 'Agency Settings')}</h1>
          <p className="text-xs text-royal-400 mt-0.5">
            {tr('زانیاری گشتی نووسینگە و لینکەکانی سۆشیال میدیا بەڕێوەببە', 'إدارة المعلومات العامة للمكتب وروابط التواصل الاجتماعي', 'Manage general agency information and social media links')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card-luxury flex items-center justify-center gap-2 py-14 text-gold-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm font-semibold">{tr('چاوەڕوان بە...', 'يرجى الانتظار...', 'Please wait...')}</span>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-6">
          {/* General Agency Info */}
          <div className="card-luxury p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-royal-800/70 pb-3">
              <Building2 className="h-4 w-4 text-gold-400" />
              <h2 className="text-sm font-bold text-white">{tr('زانیاری نووسینگە', 'معلومات المكتب', 'Agency Information')}</h2>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ناوی نووسینگە', 'اسم المكتب', 'Agency Name')}</label>
                <input
                  className="input-luxury text-sm"
                  placeholder="Houseland Real Estate"
                  value={form.name ?? ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('لینکی لۆگۆ (URL)', 'رابط الشعار (URL)', 'Logo URL')}</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="https://..."
                  value={form.logoUrl ?? ''}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ژمارە تەلەفۆنی سەرەکی', 'رقم الهاتف الرئيسي', 'Primary Phone Number')}</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="0770..."
                  value={form.phonePrimary ?? ''}
                  onChange={(e) => setForm({ ...form, phonePrimary: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ژمارە تەلەفۆنی دووەم', 'رقم الهاتف الثانوي', 'Secondary Phone Number')}</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="0750..."
                  value={form.phoneSecondary ?? ''}
                  onChange={(e) => setForm({ ...form, phoneSecondary: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('واتسئاپ', 'واتساب', 'WhatsApp')}</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="+964770..."
                  value={form.whatsapp ?? ''}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ئیمەیڵ', 'البريد الإلكتروني', 'Email')}</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="info@houseland.iq"
                  value={form.email ?? ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ناونیشانی نووسینگە', 'عنوان المكتب', 'Agency Address')}</label>
                <textarea
                  className="input-luxury text-sm resize-none"
                  rows={2}
                  placeholder={tr('سلێمانی...', 'السليمانية...', 'Sulaymaniyah...')}
                  value={form.address ?? ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* About Page Content */}
          <div className="card-luxury p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-royal-800/70 pb-3">
              <Info className="h-4 w-4 text-gold-400" />
              <div>
                <h2 className="text-sm font-bold text-white">{tr('پەیجی دەربارە (About)', 'صفحة من نحن (About)', 'About Page')}</h2>
                <p className="text-[11px] text-royal-400">
                  {tr(
                    'ناونیشان و ناوەڕۆکی پەیجی دەربارە بگۆڕە (ئەگەر بەتاڵ بێت تێکستی دیفۆڵت پیشان دەدرێت)',
                    'قم بتعديل عنوان ومحتوى صفحة من نحن (سيتم عرض النص الافتراضي إذا ترك فارغاً)',
                    'Edit the About page title and content (default text is shown if left empty)'
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ناونیشانی پەیجی دەربارە', 'عنوان صفحة من نحن', 'About Page Title')}</label>
                <input
                  className="input-luxury text-sm"
                  placeholder={tr('دەربارەی Houseland Real Estate', 'حول Houseland Real Estate', 'About Houseland Real Estate')}
                  value={form.aboutTitle ?? ''}
                  onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">{tr('ناوەڕۆکی پەیجی دەربارە', 'محتوى صفحة من نحن', 'About Page Content')}</label>
                <textarea
                  className="input-luxury text-sm min-h-[120px]"
                  rows={4}
                  placeholder={tr('دەربارەی نووسینگە و خزمەتگوزارییەکان بنووسە...', 'اكتب نبذة عن المكتب والخدمات...', 'Write about the agency and services...')}
                  value={form.aboutContent ?? ''}
                  onChange={(e) => setForm({ ...form, aboutContent: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Social Media Section */}
          <div className="card-luxury p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-royal-800/70 pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-gold-400" />
                <div>
                  <h2 className="text-sm font-bold text-white">{tr('سۆشیال میدیا', 'التواصل الاجتماعي', 'Social Media')}</h2>
                  <p className="text-[11px] text-royal-400">
                    {tr(
                      'ئایکۆن و لینک هەڵبژێرە — دەتوانیت چەند پەیجی فەیسبووک یان سۆشیال میدیای تر زیاد بکەیت',
                      'اختر الأيقونة والرابط — يمكنك إضافة عدة صفحات فيسبوك أو حسابات تواصل أخرى',
                      'Choose icon and link — you can add multiple Facebook pages or other social links'
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => addSocialLink('facebook')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/40 bg-gold-500/15 px-3.5 py-2 text-xs font-bold text-gold-300 transition hover:bg-gold-500/25 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>{tr('زیادکردنی سۆشیال میدیا', 'إضافة حساب تواصل', 'Add Social Link')}</span>
              </button>
            </div>

            {socialLinks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-royal-700/80 bg-royal-950/40 py-8 text-center">
                <Share2 className="mx-auto h-8 w-8 text-royal-500/60" />
                <p className="mt-2 text-xs text-royal-400">{tr('هێشتا هیچ لینکی سۆشیال میدیا زیاد نەکراوە.', 'لم تتم إضافة أي روابط تواصل اجتماعي بعد.', 'No social media links have been added yet.')}</p>
                <button
                  type="button"
                  onClick={() => addSocialLink('facebook')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold-500/35 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {tr('یەکەم لینک زیاد بکە', 'أضف الرابط الأول', 'Add first link')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {socialLinks.map((item, idx) => {
                  const meta = getPlatformMeta(item.platform);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-royal-800/80 bg-royal-950/60 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${meta.badgeClass}`}>
                            <SocialIcon platform={item.platform} className="h-4 w-4" />
                          </span>
                          <span className="text-xs font-bold text-royal-200">
                            #{idx + 1} · {getPlatformLabel(item.platform, lang)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeSocialLink(item.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/20 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{tr('لابردن', 'إزالة', 'Remove')}</span>
                        </button>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            {tr('ئایکۆن / پلاتفۆرم', 'الأيقونة / المنصة', 'Icon / Platform')}
                          </label>
                          <select
                            className="input-luxury text-xs py-2"
                            value={item.platform}
                            onChange={(e) =>
                              updateSocialLink(item.id, {
                                platform: e.target.value as SocialPlatform,
                              })
                            }
                          >
                            {SOCIAL_PLATFORMS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {getPlatformLabel(p.id, lang)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            {tr('ناو / تێبینی (ئارەزوومەندانە)', 'الاسم / ملاحظة (اختياري)', 'Label / Note (optional)')}
                          </label>
                          <input
                            type="text"
                            className="input-luxury text-xs py-2"
                            placeholder={tr('نموونە: پەیجی سەرەکی', 'مثال: الصفحة الرئيسية', 'e.g. Main page')}
                            value={item.label ?? ''}
                            onChange={(e) =>
                              updateSocialLink(item.id, { label: e.target.value })
                            }
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            {tr('لینک (URL) *', 'الرابط (URL) *', 'Link (URL) *')}
                          </label>
                          <input
                            type="url"
                            required
                            className="input-luxury text-xs py-2 dir-ltr"
                            placeholder={meta.placeholder}
                            value={item.url}
                            onChange={(e) =>
                              updateSocialLink(item.id, { url: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Live Preview */}
            {socialLinks.some((s) => s.url.trim()) && (
              <div className="rounded-2xl border border-royal-800/70 bg-royal-900/40 p-3.5 space-y-2">
                <p className="text-[11px] font-semibold text-royal-400">{tr('پێشبینین لە ئەپەکە:', 'معاينة في التطبيق:', 'App Preview:')}</p>
                <SocialLinksBar links={socialLinks} />
              </div>
            )}
          </div>

          {error && (
            <p className="rounded-xl bg-red-500/15 px-3.5 py-2.5 text-xs text-red-300">{error}</p>
          )}
          {savedOk && (
            <p className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
              <Check className="h-4 w-4" />
              {tr('ڕێکخستنەکان بە سەرکەوتوویی پاشەکەوت کران', 'تم حفظ الإعدادات بنجاح', 'Settings saved successfully')}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-gold px-6 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {saving ? tr('پاشەکەوتکردن...', 'جاري الحفظ...', 'Saving...') : tr('پاشەکەوتکردنی ڕێکخستنەکان', 'حفظ الإعدادات', 'Save Settings')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
