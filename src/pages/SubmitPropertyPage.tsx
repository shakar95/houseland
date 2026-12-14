import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { api, clearApiCache, resolveApiUrl } from '@/lib/api';
import { Link } from 'react-router-dom';
import { getAccessToken, isAppleSignInSupported, signInWithApple, signInWithGoogle } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { PropertyImageUpload } from '@/components/PropertyImageUpload';
import { uploadPropertyImages } from '@/lib/uploadPropertyImages';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';
import { NeighborhoodSingleSelect } from '@/components/NeighborhoodSingleSelect';
import { FacingSelect } from '@/components/FacingSelect';
import { formatPrice } from '@/lib/format';
import { readNumberInput } from '@/lib/numberInput';
import { prefetchPropertyVideo } from '@/lib/videoPrefetch';
import { OwnerContactPicker, type OwnerContactData } from '@/components/OwnerContactPicker';
import { saveOwnerContact } from '@/lib/ownerContactService';
import type { Property } from '@/types';

const propertyTypes = ['HOUSE', 'APARTMENT', 'VILLA', 'LAND', 'COMMERCIAL', 'SHOP', 'FARM'] as const;
const transactionTypes = ['FOR_SALE', 'FOR_RENT', 'FOR_EXCHANGE'] as const;
const residentialTypes = new Set(['HOUSE', 'APARTMENT', 'VILLA']);

const empty = {
  code: '',
  description: '',
  propertyType: 'HOUSE',
  transactionType: 'FOR_SALE',
  areaSqm: 0,
  frontageMeters: undefined as number | undefined,
  streetWidth: undefined as number | undefined,
  streetWidth2: undefined as number | undefined,
  isCorner: false,
  dimensions: '',
  price: 0,
  currency: 'USD',
  floors: undefined as number | undefined,
  bedrooms: undefined as number | undefined,
  facing: '',
  latitude: 35.556,
  longitude: 45.432,
  neighborhood: '',
  nearestLandmark: '',
  images: [] as string[],
  videoLink: '',
};

export function SubmitPropertyPage() {
  const { t, enumLabel, lang, tr } = useLanguage();
  const { profile, loading, refreshProfile } = useAuth();
  const { neighborhoods } = useNeighborhoods();
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [ownerContact, setOwnerContact] = useState<OwnerContactData | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [imageError, setImageError] = useState('');
  const [pendingSubmittedCode, setPendingSubmittedCode] = useState<string | null>(null);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'apple' | null>(null);

  if (loading) return <p className="py-20 text-center">{t.common.loading}</p>;

  if (!profile) {
    return (
      <div className="app-page py-16 text-center">
        <h1 className="font-display text-3xl text-gold-400">{t.submit.signInTitle}</h1>
        <p className="mt-4 text-royal-300">
          {isAppleSignInSupported
            ? t.submit.signInDesc
            : tr(
                'بە گووگڵ خۆت تۆمار بکە و موڵکەکەت بنێرە بۆ پێداچوونەوە.',
                'سجل الدخول بجوجل وأرسل عقارك للمراجعة.',
                'Sign in with Google to submit your property for review.',
              )}
        </p>
        <Link to="/login" className="btn-gold mt-6 inline-flex">
          {t.auth.signIn}
        </Link>
        <div className="mx-auto mt-3 flex w-full max-w-xs flex-col gap-2.5">
          <button
            type="button"
            disabled={oauthLoading !== null}
            onClick={async () => {
              setOauthLoading('google');
              try {
                await signInWithGoogle();
                const token = await getAccessToken();
                if (token) await refreshProfile();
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
              disabled={oauthLoading !== null}
              onClick={async () => {
                setOauthLoading('apple');
                try {
                  await signInWithApple();
                  const token = await getAccessToken();
                  if (token) await refreshProfile();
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

  const isStaffUser = profile.role === 'ADMIN' || profile.role === 'STAFF';
  const showFloorsField = residentialTypes.has(form.propertyType);
  const isApartment = form.propertyType === 'APARTMENT';
  const floorsLabel = isApartment ? t.submit.floorLevelLabel : t.submit.floorsCountLabel;
  const floorsPlaceholder = isApartment ? t.submit.floorLevelPlaceholder : t.submit.floorsCountPlaceholder;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasVideo = Boolean(form.videoLink?.trim());
    if (!imageFiles.length && !hasVideo) {
      setImageError(t.submit.imageOrVideoRequired);
      setMessageIsError(true);
      setMessage(t.submit.imageOrVideoRequired);
      return;
    }

    setSubmitting(true);
    setUploadingImages(Boolean(imageFiles.length));
    setMessage('');
    setMessageIsError(false);
    setImageError('');
    try {
      const images = imageFiles.length ? await uploadPropertyImages(imageFiles) : [];
      setUploadingImages(false);
      const isStaffSubmit = profile?.role === 'ADMIN' || profile?.role === 'STAFF';
      const created = await api.post<Property>('/api/properties', {
        ...form,
        code: isStaffSubmit ? form.code.trim() : '',
        title: `${enumLabel(form.propertyType)} — ${getNeighborhoodLabelByName(form.neighborhood, neighborhoods, lang)}`,
        currency: 'USD',
        images,
        ownerContact: isStaffSubmit && ownerContact ? ownerContact : null,
        frontageMeters: form.frontageMeters ?? null,
        streetWidth: form.streetWidth ?? null,
        streetWidth2: form.isCorner ? (form.streetWidth2 ?? null) : null,
        isCorner: form.isCorner,
        nearestLandmark: form.nearestLandmark?.trim() || null,
        facing: form.facing || null,
        floors: form.floors ?? null,
        bedrooms: form.bedrooms ?? null,
        bathrooms: null,
        dimensions: form.dimensions || null,
        videoLink: form.videoLink || null,
      });

      if (isStaffSubmit && ownerContact) {
        const targetCode = created?.code || form.code.trim();
        if (targetCode) {
          await saveOwnerContact(targetCode, ownerContact).catch(() => {});
        }
      }

      clearApiCache('/api/properties');
      if (form.videoLink) void prefetchPropertyVideo(form.videoLink);
      if (isStaffSubmit) {
        setMessage(t.submit.successApproved);
        navigate('/');
      } else {
        setForm(empty);
        setImageFiles([]);
        setPendingSubmittedCode(created?.code || '');
      }
    } catch (err) {
      setUploadingImages(false);
      setMessageIsError(true);
      const code = err instanceof Error ? err.message : '';
      if (code === 'STORAGE_NOT_CONFIGURED') {
        setMessage(t.submit.storageNotConfigured);
      } else if (code === 'STORAGE_BUCKET_MISSING') {
        setMessage(t.submit.storageBucketMissing);
      } else if (code === 'NOT_AUTHENTICATED') {
        setMessage(t.submit.signInTitle);
      } else {
        setMessage(err instanceof Error ? err.message : t.submit.failed);
      }
    } finally {
      setSubmitting(false);
      setUploadingImages(false);
    }
  };

  if (pendingSubmittedCode !== null) {
    return (
      <div className="app-page flex min-h-[60vh] flex-col items-center justify-center py-12 text-center">
        <div className="card-luxury w-full max-w-md space-y-4 p-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-500/40 bg-gold-500/15 text-gold-400">
            <span className="text-2xl">✓</span>
          </div>
          <h2 className="font-display text-xl font-bold text-gold-400">{t.submit.success}</h2>
          {pendingSubmittedCode && (
            <p className="text-sm text-royal-300">
              {t.filters.code}: <span className="font-mono font-bold text-gold-300">#{pendingSubmittedCode}</span>
            </p>
          )}
          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate('/my-properties')}
              className="btn-gold flex-1 text-sm"
            >
              {tr('موڵکەکانم', 'عقاراتي', 'My Properties')}
            </button>
            <button
              type="button"
              onClick={() => setPendingSubmittedCode(null)}
              className="btn-outline-gold flex-1 text-sm"
            >
              {t.app.addProperty}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-page pb-6">
      <h1 className="text-xl font-bold text-gold-400">{t.submit.pageTitle}</h1>
      {!isStaffUser && <p className="mt-2 text-royal-300">{t.submit.intro}</p>}
      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        <textarea
          className="input-luxury min-h-[120px]"
          placeholder={t.submit.descriptionPlaceholder}
          required
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        {isStaffUser && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="filter-label">
                {tr('کۆدی موڵک (بۆ نموونە: 123)', 'رمز العقار (مثال: 123)', 'Property Code (e.g. 123)')}
              </label>
              <input
                type="text"
                inputMode="numeric"
                className="input-luxury mt-1"
                placeholder={tr('بەتاڵ جێبهێڵە بۆ ئۆتۆماتیک...', 'اتركه فارغاً للتوليد التلقائي...', 'Leave blank for auto-generate...')}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div></div>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="filter-label">{t.submit.propertyTypeLabel}</label>
            <select
              className="input-luxury mt-1"
              value={form.propertyType}
              onChange={(e) => setForm({ ...form, propertyType: e.target.value, floors: undefined })}
            >
              {propertyTypes.map((type) => (
                <option key={type} value={type}>
                  {enumLabel(type)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="filter-label">{t.submit.transactionTypeLabel}</label>
            <select
              className="input-luxury mt-1"
              value={form.transactionType}
              onChange={(e) => setForm({ ...form, transactionType: e.target.value })}
            >
              {transactionTypes.map((type) => (
                <option key={type} value={type}>
                  {enumLabel(type)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            type="text"
            inputMode="decimal"
            className="input-luxury"
            placeholder={t.submit.areaPlaceholder}
            required
            value={form.areaSqm || ''}
            onChange={(e) => setForm({ ...form, areaSqm: readNumberInput(e.target.value) ?? 0 })}
          />
          <div>
            <input
              type="text"
              inputMode="decimal"
              className="input-luxury w-full"
              placeholder={t.submit.pricePlaceholder}
              required
              value={form.price || ''}
              onChange={(e) => setForm({ ...form, price: readNumberInput(e.target.value) ?? 0 })}
            />
            {lang !== 'en' && form.price > 0 && (
              <p className="mt-1.5 text-sm font-medium text-gold-400">
                {formatPrice(form.price, form.currency, lang)}
              </p>
            )}
          </div>
        </div>

        {/* پێش (Frontage) و کۆڵان (Street Width) و ڕوکن (Corner) */}
        <div className="rounded-xl border border-royal-800/80 bg-royal-950/40 p-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="filter-label">{t.submit.frontageLabel}</label>
              <input
                type="number"
                min={0}
                step="any"
                className="input-luxury mt-1"
                placeholder={t.submit.frontagePlaceholder}
                value={form.frontageMeters ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    frontageMeters: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="filter-label">
                  {form.isCorner ? t.submit.streetWidth1Label : t.submit.streetWidthLabel}
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gold-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isCorner}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isCorner: e.target.checked,
                        streetWidth2: e.target.checked ? form.streetWidth2 : undefined,
                      })
                    }
                    className="h-4 w-4 rounded border-royal-700 bg-royal-900 text-gold-500 focus:ring-gold-500 focus:ring-offset-royal-950 cursor-pointer"
                  />
                  <span>{t.submit.isCornerLabel}</span>
                </label>
              </div>
              <input
                type="number"
                min={0}
                step="any"
                className="input-luxury mt-1"
                placeholder={form.isCorner ? t.submit.streetWidth1Label : t.submit.streetWidthPlaceholder}
                value={form.streetWidth ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    streetWidth: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </div>
          </div>

          {form.isCorner && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div></div>
              <div>
                <label className="filter-label">{t.submit.streetWidth2Label}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  className="input-luxury mt-1"
                  placeholder={t.submit.streetWidth2Label}
                  value={form.streetWidth2 ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      streetWidth2: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                />
              </div>
            </div>
          )}
        </div>

        {showFloorsField && (
          <div>
            <label className="filter-label">{floorsLabel}</label>
            <input
              type="number"
              min={1}
              className="input-luxury mt-1"
              placeholder={floorsPlaceholder}
              value={form.floors ?? ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  floors: e.target.value ? Number(e.target.value) : undefined,
                })
              }
            />
          </div>
        )}

        <div>
          <label className="filter-label">{t.submit.facingLabel}</label>
          <FacingSelect
            value={form.facing}
            onChange={(val) => setForm({ ...form, facing: val })}
            className="input-luxury mt-1"
          />
        </div>
        <div>
          <label className="filter-label">{t.submit.neighborhoodLabel}</label>
          <NeighborhoodSingleSelect
            value={form.neighborhood}
            allowAdd
            onChange={(val, picked) => {
              const nData = picked || neighborhoods.find((n) => n.name === val);
              if (nData) {
                setForm({ ...form, neighborhood: val, latitude: nData.latitude, longitude: nData.longitude });
              } else {
                setForm({ ...form, neighborhood: val });
              }
            }}
            className="input-luxury mt-1"
          />
        </div>
        <div>
          <label className="filter-label">{t.submit.nearestLandmarkLabel}</label>
          <input
            type="text"
            className="input-luxury mt-1"
            placeholder={t.submit.nearestLandmarkPlaceholder}
            value={form.nearestLandmark}
            onChange={(e) => setForm({ ...form, nearestLandmark: e.target.value })}
          />
        </div>
        <LocationPicker
          latitude={form.latitude}
          longitude={form.longitude}
          onChange={(lat, lng) => setForm({ ...form, latitude: lat, longitude: lng })}
        />
        <PropertyImageUpload
          files={imageFiles}
          onChange={(next) => {
            setImageFiles(next);
            setImageError('');
          }}
          disabled={submitting}
          error={imageError}
        />
        <input
          className="input-luxury"
          placeholder={t.submit.videoPlaceholder}
          value={form.videoLink}
          onChange={(e) => setForm({ ...form, videoLink: e.target.value })}
          onBlur={async (e) => {
            const val = e.target.value.trim();
            if (val && (val.includes('facebook.com/share/') || val.includes('fb.watch/'))) {
              try {
                const res = await fetch(resolveApiUrl(`/api/resolve-video-url?url=${encodeURIComponent(val)}`));
                const data = await res.json();
                if (data?.resolvedUrl) {
                  setForm((prev) => ({ ...prev, videoLink: data.resolvedUrl }));
                }
              } catch {}
            }
          }}
        />
        {(profile?.role === 'ADMIN' || profile?.role === 'STAFF') && (
          <OwnerContactPicker
            value={ownerContact}
            onChange={setOwnerContact}
          />
        )}
        {message && (
          <p className={messageIsError ? 'text-red-300' : 'text-gold-300'}>{message}</p>
        )}
        <button type="submit" disabled={submitting} className="btn-gold w-full">
          {uploadingImages
            ? t.submit.uploadingImages
            : submitting
              ? t.submit.submitting
              : isStaffUser
                ? t.submit.publishDirectlyButton
                : t.submit.submitButton}
        </button>
      </form>
    </div>
  );
}
