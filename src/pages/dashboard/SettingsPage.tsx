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
import {
  SOCIAL_PLATFORMS,
  SocialIcon,
  SocialLinksBar,
  getPlatformMeta,
} from '@/components/SocialLinksBar';
import type { AgencySettings, SocialLink, SocialPlatform } from '@/types';

export function SettingsPage() {
  const { profile } = useAuth();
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
    return <p className="text-royal-400">دەسترسی ئەدمین پێویستە.</p>;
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
      setError(err instanceof Error ? err.message : 'پاشەکەوتکردن سەرکەوتوو نەبوو');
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
          <h1 className="font-display text-2xl font-bold text-gold-400">ڕێکخستنەکانی نووسینگە</h1>
          <p className="text-xs text-royal-400 mt-0.5">
            زانیاری گشتی نووسینگە و لینکەکانی سۆشیال میدیا بەڕێوەببە
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card-luxury flex items-center justify-center gap-2 py-14 text-gold-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm font-semibold">چاوەڕوان بە...</span>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-6">
          {/* General Agency Info */}
          <div className="card-luxury p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-royal-800/70 pb-3">
              <Building2 className="h-4 w-4 text-gold-400" />
              <h2 className="text-sm font-bold text-white">زانیاری نووسینگە</h2>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ناوی نووسینگە</label>
                <input
                  className="input-luxury text-sm"
                  placeholder="Houseland Real Estate"
                  value={form.name ?? ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">لینکی لۆگۆ (URL)</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="https://..."
                  value={form.logoUrl ?? ''}
                  onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ژمارە تەلەفۆنی سەرەکی</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="0770..."
                  value={form.phonePrimary ?? ''}
                  onChange={(e) => setForm({ ...form, phonePrimary: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ژمارە تەلەفۆنی دووەم</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="0750..."
                  value={form.phoneSecondary ?? ''}
                  onChange={(e) => setForm({ ...form, phoneSecondary: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">واتسئاپ</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="+964770..."
                  value={form.whatsapp ?? ''}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ئیمەیڵ</label>
                <input
                  className="input-luxury text-sm dir-ltr"
                  placeholder="info@houseland.iq"
                  value={form.email ?? ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-royal-300">ناونیشانی نووسینگە</label>
                <textarea
                  className="input-luxury text-sm resize-none"
                  rows={2}
                  placeholder="سلێمانی..."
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
                <h2 className="text-sm font-bold text-white">پەیجی دەربارە (About)</h2>
                <p className="text-[11px] text-royal-400">
                  ناونیشان و ناوەڕۆکی پەیجی دەربارە بگۆڕە (ئەگەر بەتاڵ بێت تێکستی دیفۆڵت پیشان دەدرێت)
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ناونیشانی پەیجی دەربارە</label>
                <input
                  className="input-luxury text-sm"
                  placeholder="دەربارەی Houseland Real Estate"
                  value={form.aboutTitle ?? ''}
                  onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-royal-300">ناوەڕۆکی پەیجی دەربارە</label>
                <textarea
                  className="input-luxury text-sm min-h-[120px]"
                  rows={4}
                  placeholder="دەربارەی نووسینگە و خزمەتگوزارییەکان بنووسە..."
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
                  <h2 className="text-sm font-bold text-white">سۆشیال میدیا</h2>
                  <p className="text-[11px] text-royal-400">
                    ئایکۆن و لینک هەڵبژێرە — دەتوانیت چەند پەیجی فەیسبووک یان سۆشیال میدیای تر زیاد بکەیت
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => addSocialLink('facebook')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/40 bg-gold-500/15 px-3.5 py-2 text-xs font-bold text-gold-300 transition hover:bg-gold-500/25 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>زیادکردنی سۆشیال میدیا</span>
              </button>
            </div>

            {socialLinks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-royal-700/80 bg-royal-950/40 py-8 text-center">
                <Share2 className="mx-auto h-8 w-8 text-royal-500/60" />
                <p className="mt-2 text-xs text-royal-400">هێشتا هیچ لینکی سۆشیال میدیا زیاد نەکراوە.</p>
                <button
                  type="button"
                  onClick={() => addSocialLink('facebook')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold-500/35 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  یەکەم لینک زیاد بکە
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
                            #{idx + 1} · {meta.name}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeSocialLink(item.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-500/25 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/20 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>لابردن</span>
                        </button>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            ئایکۆن / پلاتفۆرم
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
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            ناو / تێبینی (ئارەزوومەندانە)
                          </label>
                          <input
                            type="text"
                            className="input-luxury text-xs py-2"
                            placeholder="نموونە: پەیجی سەرەکی"
                            value={item.label ?? ''}
                            onChange={(e) =>
                              updateSocialLink(item.id, { label: e.target.value })
                            }
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-royal-400">
                            لینک (URL) *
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
                <p className="text-[11px] font-semibold text-royal-400">پێشبینین لە ئەپەکە:</p>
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
              ڕێکخستنەکان بە سەرکەوتوویی پاشەکەوت کران
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-gold px-6 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {saving ? 'پاشەکەوتکردن...' : 'پاشەکەوتکردنی ڕێکخستنەکان'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
