import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Trash2, X, Save, AlertTriangle, ExternalLink, ChevronRight, ChevronLeft, Clock } from 'lucide-react';
import { api, clearApiCache, resolveApiUrl } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';
import { LocationPicker } from '@/components/maps/LocationPicker';
import { PropertyImageUpload } from '@/components/PropertyImageUpload';
import { uploadPropertyImages } from '@/lib/uploadPropertyImages';
import { TeamContactModal } from '@/components/TeamContactModal';
import { PendingChangesPanel } from '@/components/PendingChangesPanel';
import type { PendingChangesPayload, Property } from '@/types';

import { NeighborhoodSingleSelect } from '@/components/NeighborhoodSingleSelect';
import { FacingSelect } from '@/components/FacingSelect';
import { formatPrice } from '@/lib/format';
import { readNumberInput } from '@/lib/numberInput';
import { OwnerContactPicker, type OwnerContactData } from '@/components/OwnerContactPicker';
import { getOwnerContact, saveOwnerContact } from '@/lib/ownerContactService';

const propertyTypes = ['HOUSE', 'APARTMENT', 'VILLA', 'LAND', 'COMMERCIAL', 'SHOP', 'FARM'] as const;
const transactionTypes = ['FOR_SALE', 'FOR_RENT', 'FOR_EXCHANGE'] as const;
const residentialTypes = new Set(['HOUSE', 'APARTMENT', 'VILLA']);
const statusOptions = ['APPROVED', 'PENDING', 'REJECTED', 'SOLD', 'RENTED'] as const;

export function EditPropertyPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { t, enumLabel, rtl, lang, formatNum, tr } = useLanguage();
  const { profile, loading: authLoading } = useAuth();
  const { neighborhoods } = useNeighborhoods();

  const [loadingProperty, setLoadingProperty] = useState(true);
  const [propertyId, setPropertyId] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<PendingChangesPayload | null>(null);
  const [showDeleteContactModal, setShowDeleteContactModal] = useState(false);
  const [approvingChanges, setApprovingChanges] = useState(false);
  const [ownerContact, setOwnerContact] = useState<OwnerContactData | null>(null);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);

  const [form, setForm] = useState({
    description: '',
    propertyType: 'HOUSE' as string,
    transactionType: 'FOR_SALE' as string,
    areaSqm: 0,
    price: 0,
    currency: 'USD' as 'USD' | 'IQD',
    frontageMeters: undefined as number | undefined,
    streetWidth: undefined as number | undefined,
    streetWidth2: undefined as number | undefined,
    isCorner: false,
    nearestLandmark: '',
    dimensions: '',
    floors: undefined as number | undefined,
    bedrooms: undefined as number | undefined,
    facing: '',
    neighborhood: '',
    latitude: 35.556,
    longitude: 45.432,
    videoLink: '',
    status: 'APPROVED' as string,
    code: '',
  });

  const isAdmin = profile?.role === 'ADMIN' || profile?.role === 'STAFF';

  useEffect(() => {
    if (!code || authLoading) return;
    setLoadingProperty(true);
    api
      .get<Property>(`/api/properties/${code}`, { auth: true })
      .then((prop) => {
        setPropertyId(prop.id);
        setIsOwner(Boolean(prop.isOwner || (profile && prop.submitterId === profile.id)));
        setPendingChanges(prop.pendingChanges ?? null);
        const staged = !isAdmin ? prop.pendingChanges?.changes : undefined;
        const pick = <K extends keyof Property>(field: K): Property[K] =>
          staged && field in staged ? (staged[field].after as Property[K]) : prop[field];

        setExistingImages((pick('images') as string[]) || []);
        setForm({
          description: (pick('description') as string) || '',
          propertyType: pick('propertyType') as string,
          transactionType: pick('transactionType') as string,
          areaSqm: (pick('areaSqm') as number) || 0,
          price: (pick('price') as number) || 0,
          currency: ((pick('currency') as string) as any) || 'USD',
          frontageMeters: (pick('frontageMeters') as number | null) ?? undefined,
          streetWidth: (pick('streetWidth') as number | null) ?? undefined,
          streetWidth2: (pick('streetWidth2') as number | null) ?? undefined,
          isCorner: Boolean(pick('isCorner')),
          nearestLandmark: (pick('nearestLandmark') as string | null) || '',
          dimensions: (pick('dimensions') as string | null) || '',
          floors: (pick('floors') as number | null) ?? undefined,
          bedrooms: (pick('bedrooms') as number | null) ?? undefined,
          facing: (pick('facing') as string | null) || '',
          neighborhood: (pick('neighborhood') as string) || (neighborhoods.length > 0 ? neighborhoods[0].name : ''),
          latitude: (pick('latitude') as number) || 35.556,
          longitude: (pick('longitude') as number) || 45.432,
          videoLink: (pick('videoLink') as string | null) || '',
          status: prop.status,
          code: prop.code || '',
        });
      })
      .catch((err) => {
        console.error('Failed to load property:', err);
        setMessage(t.submit.propertyNotFound);
        setMessageIsError(true);
      })
      .finally(() => {
        setLoadingProperty(false);
      });

    if (isAdmin) {
      getOwnerContact(code).then(setOwnerContact).catch(() => {});
    }
  }, [code, authLoading, isAdmin, profile?.id]);

  if (authLoading || loadingProperty) {
    return (
      <div className="app-page py-20 text-center">
        <p className="text-royal-400">{t.common.loading}</p>
      </div>
    );
  }

  const canEdit = isAdmin || isOwner;

  if (!profile || !canEdit) {
    return (
      <div className="app-page py-20 text-center">
        <AlertTriangle className="mx-auto h-12 w-12 text-red-400" />
        <h1 className="mt-4 text-xl font-bold text-red-400">
          {tr('ڕێگەپێدراو نیت!', 'غير مصرح لك!', 'Unauthorized!')}
        </h1>
        <p className="mt-2 text-royal-300">
          {tr(
            'تەنها خاوەنی موڵکەکە یان بەڕێوەبەری سیستم دەتوانێت ئەم موڵکە دەستکاری بکات.',
            'فقط مالك العقار أو مسؤول النظام يمكنه تعديل هذا العقار.',
            'Only the property owner or an administrator can edit this property.'
          )}
        </p>
        <Link to="/" className="btn-gold mt-6 inline-flex">
          {tr('گەڕانەوە بۆ پەڕەی سەرەکی', 'العودة إلى الرئيسية', 'Back to Home')}
        </Link>
      </div>
    );
  }

  const showFloorsField = residentialTypes.has(form.propertyType);
  const isApartment = form.propertyType === 'APARTMENT';
  const floorsLabel = isApartment ? t.submit.floorLevelLabel : t.submit.floorsCountLabel;
  const floorsPlaceholder = isApartment ? t.submit.floorLevelPlaceholder : t.submit.floorsCountPlaceholder;
  const BackIcon = rtl ? ArrowRight : ArrowLeft;

  const removeExistingImage = (idx: number) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveExistingForward = (index: number) => {
    if (index === 0) return;
    setExistingImages((prev) => {
      const next = [...prev];
      const temp = next[index - 1];
      next[index - 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const moveExistingBackward = (index: number) => {
    if (index === existingImages.length - 1) return;
    setExistingImages((prev) => {
      const next = [...prev];
      const temp = next[index + 1];
      next[index + 1] = next[index];
      next[index] = temp;
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (existingImages.length === 0 && newImageFiles.length === 0) {
      setMessageIsError(true);
      setMessage(t.submit.imageRequired);
      return;
    }

    setSaving(true);
    setMessage('');
    setMessageIsError(false);

    try {
      let finalImages = [...existingImages];
      if (newImageFiles.length > 0) {
        const uploadedUrls = await uploadPropertyImages(newImageFiles);
        finalImages = [...finalImages, ...uploadedUrls];
      }

      const payload: Record<string, unknown> = {
        title: `${enumLabel(form.propertyType)} — ${getNeighborhoodLabelByName(form.neighborhood, neighborhoods, lang)}`,
        description: form.description,
        propertyType: form.propertyType,
        transactionType: form.transactionType,
        areaSqm: form.areaSqm,
        price: form.price,
        currency: form.currency,
        neighborhood: form.neighborhood,
        frontageMeters: form.frontageMeters ?? null,
        streetWidth: form.streetWidth ?? null,
        streetWidth2: form.isCorner ? (form.streetWidth2 ?? null) : null,
        isCorner: form.isCorner,
        nearestLandmark: form.nearestLandmark?.trim() || null,
        dimensions: form.dimensions || null,
        floors: form.floors ?? null,
        bedrooms: form.bedrooms ?? null,
        bathrooms: null,
        facing: form.facing || null,
        latitude: form.latitude,
        longitude: form.longitude,
        videoLink: form.videoLink || null,
        images: finalImages,
      };

      if (isAdmin) {
        payload.code = form.code.trim();
        payload.status = form.status;
        payload.ownerContact = ownerContact ? ownerContact : null;
      }

      await api.patch(`/api/properties/${propertyId}`, payload);
      if (isAdmin) {
        await saveOwnerContact(form.code.trim(), ownerContact).catch(() => {});
      }
      clearApiCache('/api/properties');
      setMessage(
        isAdmin
          ? t.submit.editSuccess
          : tr(
              'گۆڕانکارییەکان پاشەکەوت کران و نێردران بۆ چاوەڕوانی پەسەندکردنی ئەدمین!',
              'تم حفظ التعديلات وإرسالها للموافقة من قِبل الإدارة!',
              'Changes saved and sent for admin approval!'
            )
      );
      setTimeout(() => {
        navigate(isAdmin ? `/property/${form.code.trim()}` : '/my-properties');
      }, 1200);
    } catch (err) {
      console.error('Save failed:', err);
      setMessageIsError(true);
      setMessage(err instanceof Error ? err.message : t.submit.failed);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t.submit.deleteConfirm)) return;
    setDeleting(true);
    try {
      await api.delete(`/api/properties/${propertyId}`);
      alert(tr('موڵکەکە بە سەرکەوتوویی سڕایەوە.', 'تم حذف العقار بنجاح.', 'Property deleted successfully.'));
      navigate('/dashboard/properties');
    } catch (err) {
      alert(tr('سڕینەوەی موڵکەکە سەرکەوتوو نەبوو.', 'فشل حذف العقار.', 'Failed to delete property.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="app-page pb-12">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-royal-800/80 pb-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/property/${code}`}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-royal-700 bg-royal-900/60 text-gold-400 hover:bg-royal-800 transition"
          >
            <BackIcon className="h-5 w-5" />
          </Link>
          <div>
            <span className="text-xs font-semibold text-gold-500">
              {tr('کۆدی موڵک:', 'رمز العقار:', 'Property Code:')} {code}
            </span>
            <h1 className="text-xl font-bold text-royal-100">{t.submit.editTitle}</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/property/${code}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-royal-700 bg-royal-800/50 px-3 py-1.5 text-xs text-royal-300 hover:text-gold-300 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{tr('بینین لە پەڕە', 'عرض الصفحة', 'View Listing')}</span>
          </Link>
          {profile?.role === 'ADMIN' ? (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-900/50 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.submit.deleteProperty}</span>
            </button>
          ) : (
            !isAdmin &&
            isOwner && (
              <button
                type="button"
                onClick={() => setShowDeleteContactModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-900/50 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.submit.deleteProperty}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Highlighted pending edits for Admin/Staff */}
      {isAdmin && pendingChanges && (
        <div className="mt-5">
          <PendingChangesPanel
            pendingChanges={pendingChanges}
            currency={form.currency}
            approving={approvingChanges}
            onApprove={async () => {
              setApprovingChanges(true);
              try {
                await api.patch(`/api/properties/${propertyId}`, { status: 'APPROVED' });
                clearApiCache('/api/properties');
                setPendingChanges(null);
                setForm((prev) => ({ ...prev, status: 'APPROVED' }));
                setMessage(
                  tr(
                    'گۆڕانکارییەکان پەسەند کران و موڵکەکە هاتەوە سەرەوە!',
                    'تمت الموافقة على التعديلات وتم رفع العقار للأعلى!',
                    'Changes approved and property bumped to top!'
                  )
                );
                setMessageIsError(false);
              } finally {
                setApprovingChanges(false);
              }
            }}
          />
        </div>
      )}

      {/* Owner edit notice */}
      {!isAdmin && isOwner && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
          <Clock className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          <span>
            {tr(
              'موڵکەکەت بە زانیارییەکانی پێشووی بەردەوام دەبێت لە پیشاندان تا گۆڕانکارییەکان لەلایەن نووسینگەوە پەسەند دەکرێن؛ دوای پەسەندکردن زانیارییەکانی نوێ دەبێتەوە و دەچێتە سەرەوە.',
              'سيستمر عرض عقارك بالمعلومات السابقة حتى تتم الموافقة على التعديلات من قِبل المكتب؛ وبعد الموافقة سيتم تحديثه ورفعه للأعلى.',
              'Your property stays visible with its previous details until the office approves your edits; once approved, it updates and moves to the top.'
            )}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="mt-6 space-y-6">
        {/* Status & Currency selector for Admin */}
        {isAdmin && (
          <div className="rounded-xl border border-gold-500/30 bg-gold-950/20 p-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="filter-label text-gold-400">{t.submit.statusLabel}</label>
                <select
                  className="input-luxury mt-1 border-gold-500/40"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {statusOptions.map((st) => (
                    <option key={st} value={st}>
                      {enumLabel(st)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="filter-label text-gold-400">{tr('جۆری دراو', 'العملة', 'Currency')}</label>
                <select
                  className="input-luxury mt-1 border-gold-500/40"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value as any })}
                >
                  <option value="USD">{tr('دۆلار ($ USD)', 'دولار ($ USD)', 'US Dollar ($ USD)')}</option>
                  <option value="IQD">{tr('دیناری عێراقی (IQD)', 'دينار عراقي (IQD)', 'Iraqi Dinar (IQD)')}</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Code (Admin only) */}
        {isAdmin && (
          <div>
            <label className="filter-label">{t.filters.code}</label>
            <input
              type="text"
              className="input-luxury mt-1 mb-4"
              placeholder={t.filters.code}
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </div>
        )}

        <div>
          <label className="filter-label">{t.submit.descriptionPlaceholder}</label>
          <textarea
            className="input-luxury mt-1 min-h-[140px]"
            placeholder={t.submit.descriptionPlaceholder}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        {/* Property Type & Transaction Type */}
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

        {/* Area & Price */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="filter-label">{t.submit.areaPlaceholder}</label>
            <input
              type="text"
              inputMode="decimal"
              className="input-luxury mt-1"
              placeholder={t.submit.areaPlaceholder}
              required
              value={form.areaSqm || ''}
              onChange={(e) => setForm({ ...form, areaSqm: readNumberInput(e.target.value) ?? 0 })}
            />
          </div>
          <div>
            <label className="filter-label">{t.filters.priceShort}</label>
            <input
              type="text"
              inputMode="decimal"
              className="input-luxury mt-1"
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

        {/* Floors & Bedrooms & Facing */}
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

        {/* Neighborhood & Landmark */}
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>

        {/* Map Location */}
        <div>
          <label className="filter-label mb-2 block">
            {tr('دیاریکردنی شوێن لەسەر نەخشە', 'تحديد الموقع على الخريطة', 'Set Location on Map')}
          </label>
          <LocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(lat, lng) => setForm({ ...form, latitude: lat, longitude: lng })}
          />
        </div>

        {/* Existing Images Management */}
        {existingImages.length > 0 && (
          <div className="rounded-xl border border-royal-800/80 bg-royal-950/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="filter-label text-gold-400">{t.submit.existingImages}</label>
              <span className="text-xs text-royal-400">
                {formatNum(existingImages.length)} {tr('وێنە', 'صور', 'photos')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {existingImages.map((imgUrl, index) => (
                <div
                  key={index}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-royal-800/80 bg-royal-900/50"
                >
                  <img src={imgUrl} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeExistingImage(index)}
                    className="absolute top-1.5 end-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-600/80 text-white hover:bg-red-500 transition shadow"
                    title={t.submit.removeImage}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  
                  {existingImages.length > 1 && (
                    <div className="absolute bottom-0 inset-x-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => moveExistingForward(index)}
                        disabled={index === 0}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:text-gold-400 disabled:opacity-30 disabled:hover:text-white"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <div className="text-xs font-bold text-white/80">{index + 1}</div>
                      <button
                        type="button"
                        onClick={() => moveExistingBackward(index)}
                        disabled={index === existingImages.length - 1}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:text-gold-400 disabled:opacity-30 disabled:hover:text-white"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload New Additional Images */}
        <div className="rounded-xl border border-royal-800/80 bg-royal-950/40 p-4 space-y-2">
          <label className="filter-label block text-gold-400">
            {tr('زیادکردنی وێنەی نوێ', 'إضافة صور جديدة', 'Add New Photos')}
          </label>
          <PropertyImageUpload
            files={newImageFiles}
            onChange={(files) => setNewImageFiles(files)}
            disabled={saving}
          />
        </div>

        {/* Video Link */}
        <div>
          <label className="filter-label">{t.submit.videoPlaceholder}</label>
          <input
            className="input-luxury mt-1"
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
        </div>

        {isAdmin && (
          <OwnerContactPicker
            value={ownerContact}
            onChange={setOwnerContact}
          />
        )}

        {message && (
          <p className={`text-sm font-medium ${messageIsError ? 'text-red-400' : 'text-green-400'}`}>
            {message}
          </p>
        )}

        {/* Submit button */}
        <div className="flex gap-4 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-gold flex-1 flex items-center justify-center gap-2 py-3 text-base"
          >
            <Save className="h-5 w-5" />
            <span>{saving ? t.submit.saving : t.submit.saveChanges}</span>
          </button>
          <Link
            to={isAdmin ? `/property/${code}` : '/my-properties'}
            className="btn-outline-gold px-6 flex items-center justify-center"
          >
            {tr('پاشگەزبوونەوە', 'إلغاء', 'Cancel')}
          </Link>
        </div>
      </form>

      <TeamContactModal
        isOpen={showDeleteContactModal}
        onClose={() => setShowDeleteContactModal(false)}
        headerTitle={tr('سڕینەوەی موڵک — تیمی فرۆشتن', 'حذف العقار — فريق المبيعات', 'Delete Property — Sales Team')}
        notice={tr(
          'بۆ سڕینەوەی موڵکەکەت پێویستە پەیوەندی بە ژمارە تەلەفۆنەکانی تیمی فرۆشتنەوە بکەیت.',
          'لحذف عقارك يجب التواصل مع أرقام هواتف فريق المبيعات.',
          'To delete your property, please contact our sales team.'
        )}
        title={tr(
          `داواکاری سڕینەوەی موڵکی #${form.code || code}`,
          `طلب حذف العقار #${form.code || code}`,
          `Request to delete property #${form.code || code}`
        )}
      />
    </div>
  );
}
