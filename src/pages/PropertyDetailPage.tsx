import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Phone,
  MessageCircle,
  Bed,
  Bath,
  Maximize,
  Compass,
  Layers,
  ChevronDown,
  ChevronUp,
  Ruler,
  Route,
  MapPin,
  Edit3,
  UserCheck,
  ShieldCheck,
  UserPlus,
  X,
  RefreshCw,
  Check,
  Trash2,
  Clock,
  Share2,
  Link2,
} from 'lucide-react';
import { api, clearApiCache } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PropertyImageGallery } from '@/components/PropertyImageGallery';
import { ObfuscatedMap } from '@/components/maps/ObfuscatedMap';
import type { Property } from '@/types';
import { formatPrice, formatCountLabel, pickCountLabel, formatNumber } from '@/lib/format';
import { getPublicSiteOrigin } from '@/lib/brand';
import { useLanguage } from '@/context/LanguageContext';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';
import { OwnerContactPicker, type OwnerContactData } from '@/components/OwnerContactPicker';
import { getOwnerContact, saveOwnerContact } from '@/lib/ownerContactService';
import { TeamContactModal } from '@/components/TeamContactModal';
import { PendingChangesPanel } from '@/components/PendingChangesPanel';

function PropertyDetailSkeleton() {
  return (
    <div className="app-page property-detail pb-6 animate-fade-in">
      <div className="property-detail-layout">
        <section className="property-detail-media">
          <div className="property-gallery property-gallery--detail">
            <div className="property-gallery-viewport animate-pulse bg-royal-900/70" />
            <div className="mt-2.5 flex gap-2 px-4 sm:px-0">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-14 w-14 rounded-xl bg-royal-900/70 animate-pulse" />
              ))}
            </div>
          </div>
        </section>

        <section className="property-detail-info space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="h-7 w-24 rounded-full bg-royal-800/80 animate-pulse" />
            <div className="flex gap-2">
              <div className="h-7 w-16 rounded-xl bg-royal-800/70 animate-pulse" />
              <div className="h-7 w-20 rounded-xl bg-royal-800/70 animate-pulse" />
            </div>
          </div>
          <div className="h-8 w-3/4 rounded-xl bg-royal-800/80 animate-pulse" />
          <div className="h-7 w-40 rounded-xl bg-gold-500/20 animate-pulse" />
          <div className="h-4 w-1/2 rounded-lg bg-royal-800/60 animate-pulse" />

          <div className="property-detail-stats">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 rounded-2xl border border-royal-800/60 bg-royal-900/50 animate-pulse" />
            ))}
          </div>

          <div className="property-detail-actions">
            <div className="h-11 rounded-xl bg-gold-500/25 animate-pulse" />
            <div className="h-11 rounded-xl bg-emerald-500/20 animate-pulse" />
          </div>

          <div className="mt-6 rounded-2xl border border-royal-800/70 bg-royal-900/35 p-5 space-y-2.5">
            <div className="h-4 w-full rounded bg-royal-800/70 animate-pulse" />
            <div className="h-4 w-11/12 rounded bg-royal-800/60 animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-royal-800/50 animate-pulse" />
          </div>
        </section>
      </div>
    </div>
  );
}

export function PropertyDetailPage() {
  const { t, lang, enumLabel, propertyDescription, tr } = useLanguage();
  const { neighborhoods } = useNeighborhoods();
  const { profile } = useAuth();
  const { code } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const previewFromState = (location.state as { previewProperty?: Property } | null)?.previewProperty;
  const initialPreview =
    previewFromState && previewFromState.code === code ? previewFromState : null;

  const [property, setProperty] = useState<Property | null>(initialPreview);
  const [fullLoaded, setFullLoaded] = useState(false);
  const [ownerContact, setOwnerContact] = useState<OwnerContactData | null>(null);
  const [showOwnerModal, setShowOwnerModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showDeleteContactModal, setShowDeleteContactModal] = useState(false);
  const [approvingChanges, setApprovingChanges] = useState(false);
  const [editingOwner, setEditingOwner] = useState<OwnerContactData | null>(null);
  const [savingOwner, setSavingOwner] = useState(false);
  const [bumping, setBumping] = useState(false);
  const [bumpedOk, setBumpedOk] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const descRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    const appMain = document.querySelector('.app-main');
    if (appMain) appMain.scrollTop = 0;
  }, [code]);

  useEffect(() => {
    setIsExpanded(false);
    const nextPreview =
      previewFromState && previewFromState.code === code ? previewFromState : null;
    setProperty((prev) => (prev?.code === code ? prev : nextPreview));
    setFullLoaded(false);
  }, [code]);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    api
      .get<Property>(`/api/properties/${code}`, { auth: Boolean(profile), cacheMs: 20_000 })
      .then((data) => {
        if (cancelled) return;
        setProperty(data);
        setFullLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setFullLoaded(true);
      });

    if (profile?.role === 'ADMIN' || profile?.role === 'STAFF') {
      getOwnerContact(code).then((c) => {
        if (!cancelled) setOwnerContact(c);
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [code, profile?.id, profile?.role]);

  const track = (event: 'phone' | 'whatsapp') => {
    if (!property) return;
    api.post(`/api/properties/${property.id}/analytics`, { event }).catch(() => {});
  };

  const title = property ? `${enumLabel(property.propertyType)} — ${getNeighborhoodLabelByName(property.neighborhood, neighborhoods, lang)}` : '';
  const localizedDescription = property
    ? lang === 'ar'
      ? (property.descriptionAr || property.description || '')
      : lang === 'en'
        ? (property.descriptionEn || property.description || '')
        : (property.description ?? '')
    : '';
  const description = property ? propertyDescription(property.code, localizedDescription) : '';
  const localizedNearestLandmark = property
    ? lang === 'ar'
      ? (property.nearestLandmarkAr || property.nearestLandmark || '')
      : lang === 'en'
        ? (property.nearestLandmarkEn || property.nearestLandmark || '')
        : (property.nearestLandmark || '')
    : '';

  // Lazy-translate existing properties that were created before Gemini auto-translation
  useEffect(() => {
    if (!property || !fullLoaded || lang === 'ku') return;
    const needsDesc = Boolean(property.description?.trim()) && (lang === 'ar' ? !property.descriptionAr : !property.descriptionEn);
    const needsLandmark =
      Boolean(property.nearestLandmark?.trim()) && (lang === 'ar' ? !property.nearestLandmarkAr : !property.nearestLandmarkEn);
    if (!needsDesc && !needsLandmark) return;

    let cancelled = false;
    api
      .post<{
        descriptionAr: string | null;
        descriptionEn: string | null;
        nearestLandmarkAr: string | null;
        nearestLandmarkEn: string | null;
      }>(`/api/properties/${property.id}/translate`, {}, { auth: false })
      .then((trData) => {
        if (cancelled) return;
        setProperty((prev) =>
          prev && prev.id === property.id
            ? {
                ...prev,
                descriptionAr: trData.descriptionAr ?? prev.descriptionAr,
                descriptionEn: trData.descriptionEn ?? prev.descriptionEn,
                nearestLandmarkAr: trData.nearestLandmarkAr ?? prev.nearestLandmarkAr,
                nearestLandmarkEn: trData.nearestLandmarkEn ?? prev.nearestLandmarkEn,
              }
            : prev,
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [property?.id, fullLoaded, lang]);

  const getShareUrl = () => {
    const base = getPublicSiteOrigin();
    if (!property) return `${base}${window.location.pathname}${window.location.search}`;
    return `${base}/property/${property.code}`;
  };

  const copyShareLink = async () => {
    const url = getShareUrl();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      /* ignore */
    }
  };

  const handleShare = async () => {
    if (!property) return;
    const url = getShareUrl();
    const shareTitle = `${title} (#${property.code})`;
    const shareText = `${title} — ${formatPrice(property.price, property.currency, lang)}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await copyShareLink();
  };

  useEffect(() => {
    const el = descRef.current;
    if (!el) return;

    const checkOverflow = () => {
      if (!isExpanded) {
        setCanExpand(el.scrollHeight > el.clientHeight + 2);
      }
    };

    const id = requestAnimationFrame(checkOverflow);
    window.addEventListener('resize', checkOverflow);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', checkOverflow);
    };
  }, [description, isExpanded]);

  if (!property) {
    return <PropertyDetailSkeleton />;
  }

  return (
    <div className="app-page property-detail pb-6 animate-fade-in">
      <div className="property-detail-layout">
        <section className="property-detail-media">
          <PropertyImageGallery
            className="property-gallery--detail"
            images={property.images}
            videoUrl={property.videoLink}
            imageCount={property.imageCount}
            alt={title}
          />
        </section>

        <section className="property-detail-info">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-bold text-gold-300 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-gold-400 animate-pulse" />
                #{property.code}
              </span>
              <span className="inline-flex items-center rounded-xl border border-royal-800 bg-royal-900/80 px-2.5 py-1 text-xs font-semibold text-royal-300">
                {enumLabel(property.transactionType)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/35 bg-gold-500/15 px-2.5 py-1.5 text-xs font-bold text-gold-300 hover:bg-gold-500/25 active:scale-95 transition"
                title={tr('شەیرکردن', 'مشاركة', 'Share')}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{tr('شەیر', 'مشاركة', 'Share')}</span>
              </button>
              <button
                type="button"
                onClick={copyShareLink}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition ${
                  linkCopied
                    ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-300'
                    : 'border-royal-700 bg-royal-900/80 text-royal-200 hover:border-gold-500/40 hover:text-gold-300'
                }`}
                title={tr('کۆپی لینک', 'نسخ الرابط', 'Copy link')}
              >
                {linkCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{tr('کۆپی کرا', 'تم النسخ', 'Copied')}</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{tr('کۆپی لینک', 'نسخ الرابط', 'Copy link')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <h1 className="property-detail-title mt-2.5">{title}</h1>
          <p className="property-detail-price font-display text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500">
            {formatPrice(property.price, property.currency, lang)}
          </p>
          <p className="property-detail-meta text-royal-300">
            {enumLabel(property.transactionType)} · {enumLabel(property.propertyType)} · {getNeighborhoodLabelByName(property.neighborhood, neighborhoods, lang)}
          </p>

          <div className="property-detail-stats">
            <div className="property-detail-stat">
              <div className="property-detail-stat-icon">
                <Maximize className="h-4 w-4" />
              </div>
              <span>{formatCountLabel(t.property.areaSqm, property.areaSqm, lang)}</span>
            </div>
            {property.bedrooms != null && (
              <div className="property-detail-stat">
                <div className="property-detail-stat-icon">
                  <Bed className="h-4 w-4" />
                </div>
                <span>{pickCountLabel(property.bedrooms, t.property.bedroom, t.property.bedrooms, lang)}</span>
              </div>
            )}
            {property.bathrooms != null && (
              <div className="property-detail-stat">
                <div className="property-detail-stat-icon">
                  <Bath className="h-4 w-4" />
                </div>
                <span>{pickCountLabel(property.bathrooms, t.property.bathroom, t.property.bathrooms, lang)}</span>
              </div>
            )}
            {property.floors != null && (
              <div className="property-detail-stat">
                <div className="property-detail-stat-icon">
                  <Layers className="h-4 w-4" />
                </div>
                <span>{formatCountLabel(t.property.floors, property.floors, lang)}</span>
              </div>
            )}
            {property.facing && (
              <div className="property-detail-stat property-detail-stat--wide">
                <div className="property-detail-stat-icon">
                  <Compass className="h-4 w-4" />
                </div>
                <span>
                  {t.property.facing}: {enumLabel(property.facing)}
                </span>
              </div>
            )}
            {property.frontageMeters != null && (
              <div className="property-detail-stat">
                <div className="property-detail-stat-icon">
                  <Ruler className="h-4 w-4" />
                </div>
                <span>
                  {t.property.frontage}: {formatNumber(property.frontageMeters, lang)} m
                </span>
              </div>
            )}
            {property.streetWidth != null && (
              <div className="property-detail-stat">
                <div className="property-detail-stat-icon">
                  <Route className="h-4 w-4" />
                </div>
                <span>
                  {t.property.streetWidth}: {formatNumber(property.streetWidth, lang)} m
                  {property.isCorner && property.streetWidth2 != null &&
                    ` × ${formatNumber(property.streetWidth2, lang)} m`}
                  {property.isCorner && ` (${t.property.corner})`}
                </span>
              </div>
            )}
            {localizedNearestLandmark && (
              <div className="property-detail-stat property-detail-stat--wide">
                <div className="property-detail-stat-icon">
                  <MapPin className="h-4 w-4" />
                </div>
                <span>
                  {t.property.nearestLandmark}: {localizedNearestLandmark}
                </span>
              </div>
            )}
          </div>

          <div className="property-detail-actions">
            <button
              type="button"
              onClick={() => { track('phone'); setShowTeamModal(true); }}
              className="btn-gold property-detail-btn"
            >
              <Phone className="h-4 w-4" /> {t.property.call}
            </button>
            <button
              type="button"
              onClick={() => { track('whatsapp'); setShowTeamModal(true); }}
              className="btn-whatsapp property-detail-btn"
            >
              <MessageCircle className="h-4 w-4" /> {t.property.whatsapp}
            </button>
          </div>

          {/* Team Contact Modal */}
          <TeamContactModal
            isOpen={showTeamModal}
            onClose={() => setShowTeamModal(false)}
            title={`${title} (#${property.code})\n${getShareUrl()}`}
          />

          <div className="relative mt-6 rounded-2xl border border-royal-800/80 bg-royal-900/35 p-4 sm:p-5 shadow-sm backdrop-blur-sm">
            {!fullLoaded && !description ? (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-4 w-full rounded bg-royal-800/70" />
                <div className="h-4 w-11/12 rounded bg-royal-800/60" />
                <div className="h-4 w-3/4 rounded bg-royal-800/50" />
              </div>
            ) : (
            <div
              ref={descRef}
              onClick={() => {
                if (canExpand) {
                  setIsExpanded((prev) => !prev);
                  if (isExpanded) {
                    descRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }
                }
              }}
              className={`text-sm leading-relaxed text-royal-200 sm:text-base whitespace-pre-wrap break-words transition-all duration-300 ${
                !isExpanded ? 'max-h-[14rem] overflow-hidden relative' : ''
              } ${canExpand ? 'cursor-pointer hover:text-white' : ''}`}
            >
              {description}
              
              {!isExpanded && canExpand && (
                <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-royal-950 via-royal-950/80 to-transparent pointer-events-none" />
              )}
            </div>
            )}

            {canExpand && (
              <button
                type="button"
                onClick={() => {
                  setIsExpanded((prev) => !prev);
                  if (isExpanded) {
                    descRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold-500/30 bg-gold-500/10 px-3.5 py-2 text-xs font-semibold text-gold-400 hover:bg-gold-500/20 hover:text-gold-300 active:scale-95 transition-all cursor-pointer"
              >
                {isExpanded ? (
                  <>
                    <span>{t.property.showLess}</span>
                    <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    <span>{t.property.showMore}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </section>
      </div>

      <section className="property-detail-map mt-8 sm:mt-10 rounded-2xl border border-royal-800/80 bg-royal-900/35 p-4 sm:p-5 shadow-sm backdrop-blur-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-500/20 bg-gold-500/10 text-gold-400">
              <MapPin className="h-4 w-4" />
            </div>
            <h2 className="font-display text-lg font-bold text-gold-300 sm:text-xl">{t.property.location}</h2>
          </div>
          <span className="text-xs font-medium text-royal-400">
            {getNeighborhoodLabelByName(property.neighborhood, neighborhoods, lang)}
          </span>
        </div>
        <div className="overflow-hidden rounded-xl border border-royal-800/60 shadow-inner">
          <ObfuscatedMap neighborhood={property.neighborhood} />
        </div>
      </section>

      {/* Personal Owner Controls (Edit + Contact Sales Team for Delete) */}
      {profile && profile.role === 'CLIENT' && property.isOwner && (
        <section className="mt-8 rounded-3xl border border-gold-500/35 bg-gradient-to-br from-royal-900/90 to-royal-950 p-5 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-gold-300">
                  {tr('بەڕێوەبردنی موڵکەکەت', 'إدارة عقارك', 'Manage Your Property')}
                </h3>
                {property.status === 'PENDING' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    <Clock className="h-3 w-3" />
                    {tr('چاوەڕوانی پەسەندکردن', 'قيد انتظار الموافقة', 'Pending approval')}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-royal-300">
                {tr(
                  'دەتوانیت زانیاری موڵکەکەت دەستکاری بکەیت؛ دوای پەسەندکردن تازە دەبێتەوە و دەچێتە سەرەوە.',
                  'يمكنك تعديل تفاصيل عقارك؛ وبعد الموافقة سيتم تحديثه ورفعه للأعلى.',
                  'You can edit your property details; once approved, it will update and move to the top.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/property/${property.code}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold-500 px-4 py-2 text-xs font-bold text-royal-950 hover:bg-gold-400 transition shadow"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{tr('دەستکاریکردن', 'تعديل', 'Edit')}</span>
              </Link>
              <button
                type="button"
                onClick={() => setShowDeleteContactModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/50 transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{tr('سڕینەوە', 'حذف', 'Delete')}</span>
              </button>
            </div>
          </div>
          <TeamContactModal
            isOpen={showDeleteContactModal}
            onClose={() => setShowDeleteContactModal(false)}
            headerTitle={tr('سڕینەوەی موڵک — تیمی فرۆشتن', 'حذف العقار — فريق المبيعات', 'Delete Property — Sales Team')}
            notice={tr(
              'بۆ سڕینەوەی موڵکەکەت پێویستە پەیوەندی بە ژمارە تەلەفۆنەکانی تیمی فرۆشتنەوە بکەیت.',
              'لحذف عقارك يجب التواصل مع أرقام هواتف فريق المبيعات.',
              'To delete your property, please contact our sales team.'
            )}
            title={`${tr(
              `داواکاری سڕینەوەی موڵکی #${property.code}`,
              `طلب حذف العقار #${property.code}`,
              `Request to delete property #${property.code}`
            )}\n${getShareUrl()}`}
          />
        </section>
      )}

      {(profile?.role === 'ADMIN' || profile?.role === 'STAFF') && (
        <section className="mt-10 sm:mt-12 rounded-3xl border border-gold-500/40 bg-gradient-to-br from-royal-950 via-gold-950/20 to-royal-900/60 p-5 sm:p-6 backdrop-blur-md shadow-2xl space-y-5">
          {property.pendingChanges && (
            <PendingChangesPanel
              pendingChanges={property.pendingChanges}
              currency={property.currency}
              approving={approvingChanges}
              onApprove={async () => {
                setApprovingChanges(true);
                try {
                  const updated = await api.patch<Property>(`/api/properties/${property.id}`, { status: 'APPROVED' });
                  clearApiCache('/api/properties');
                  setProperty((prev) => (prev ? { ...prev, ...updated, status: 'APPROVED', pendingChanges: null } : prev));
                } finally {
                  setApprovingChanges(false);
                }
              }}
            />
          )}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-gold-500/20 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-3 w-3 rounded-full bg-gold-400 animate-pulse" />
              <div>
                <span className="text-base font-bold text-gold-300">
                  {tr('بەڕێوەبەرایەتی موڵک (Admin Panel)', 'لوحة إدارة العقار (Admin Panel)', 'Property Management (Admin Panel)')}
                </span>
                <p className="text-xs text-royal-300 mt-0.5">
                  {tr(
                    'دەتوانیت هەموو زانیاری و تایبەتمەندی و وێنەکانی ئەم موڵکە دەستکاری بکەیت.',
                    'يمكنك تعديل جميع تفاصيل ومواصفات وصور هذا العقار.',
                    'You can edit all details, specifications, and photos of this property.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
              <button
                type="button"
                disabled={bumping}
                onClick={async () => {
                  if (!property) return;
                  setBumping(true);
                  setBumpedOk(false);
                  try {
                    await api.post(`/api/properties/${property.id}/bump`, {});
                    clearApiCache('/api/properties');
                    setBumpedOk(true);
                    setTimeout(() => setBumpedOk(false), 3000);
                  } finally {
                    setBumping(false);
                  }
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition shadow-lg flex-1 sm:flex-initial disabled:opacity-50 ${
                  bumpedOk
                    ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-gold-500/40 bg-royal-900/80 text-gold-300 hover:bg-gold-500/15 hover:border-gold-400'
                }`}
              >
                {bumpedOk ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{tr('هاتەوە سەرەوە', 'تم الرفع للأعلى', 'Bumped to top')}</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className={`h-4 w-4 ${bumping ? 'animate-spin' : ''}`} />
                    <span>
                      {bumping
                        ? tr('نوێکردنەوە...', 'جارٍ التحديث...', 'Renewing...')
                        : tr('نوێکردنەوە (هێنانە سەرەوە)', 'تحديث (رفع للأعلى)', 'Renew (Bump to top)')}
                    </span>
                  </>
                )}
              </button>
              <Link
                to={`/property/${property.code}/edit`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold-500 px-5 py-2.5 text-sm font-bold text-royal-950 hover:bg-gold-400 transition shadow-lg flex-1 sm:flex-initial"
              >
                <Edit3 className="h-4 w-4" />
                <span>{t.submit.editProperty}</span>
              </Link>
              {profile?.role === 'ADMIN' && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    if (!property || deleting) return;
                    if (!window.confirm(t.submit.deleteConfirm)) return;
                    setDeleting(true);
                    try {
                      await api.delete(`/api/properties/${property.id}`);
                      clearApiCache('/api/properties');
                      navigate('/', { replace: true });
                    } catch {
                      alert(t.submit.failed);
                      setDeleting(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/60 px-4 py-2.5 text-sm font-bold text-red-300 hover:bg-red-900/70 hover:border-red-400 transition shadow-lg flex-1 sm:flex-initial disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{deleting ? tr('سڕینەوە...', 'جارٍ الحذف...', 'Deleting...') : t.submit.deleteProperty}</span>
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Owner Contact Card - Strictly Admin & Staff Only */}
          <div className="rounded-2xl border border-gold-500/30 bg-royal-950/80 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gold-500/20 text-gold-300 border border-gold-500/30 font-bold">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {tr('زانیاری خاوەنی موڵک (Owner Contact)', 'بيانات مالك العقار', 'Property Owner Contact')}
                  </h3>
                  <span className="text-[11px] text-royal-400">
                    {tr('تەنها بۆ ئەدمین و ستافی نووسینگە ئاشکرایە', 'مرئي فقط للإدارة وفريق المكتب', 'Visible only to office admin & staff')}
                  </span>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>{tr('نهێنی · تەنها ئەدمین', 'سري · للإدارة فقط', 'Confidential · Admin Only')}</span>
              </span>
            </div>

            {ownerContact ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-royal-800/80">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-royal-400">{tr('ناوی تەواو:', 'الاسم الكامل:', 'Full Name:')}</span>
                    <span className="text-sm font-bold text-white">{ownerContact.customerName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-royal-400">{tr('ژمارەی مۆبایل:', 'رقم الهاتف:', 'Phone Number:')}</span>
                    <span className="text-xs font-mono font-bold text-gold-300 dir-ltr">{ownerContact.phone}</span>
                  </div>
                  {ownerContact.notes && (
                    <p className="text-[11px] text-royal-400 mt-1 italic">"{ownerContact.notes}"</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={`tel:${ownerContact.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-royal-700 bg-royal-900 px-3.5 py-2 text-xs font-semibold text-royal-100 hover:border-gold-500 hover:text-gold-300 transition"
                  >
                    <Phone className="h-3.5 w-3.5 text-gold-400" />
                    <span>{t.property.call}</span>
                  </a>
                  <a
                    href={`https://wa.me/${ownerContact.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                      tr(
                        `سڵاو بەڕێز ${ownerContact.customerName}، لە ئەجەنسی Houseland دەربارەی موڵکەکەت (کۆدی #${property.code}) پەیوەندیت پێوە دەکەین.`,
                        `مرحباً أستاذ ${ownerContact.customerName}، نتواصل معك من وكالة Houseland بخصوص عقارك (رمز #${property.code}).`,
                        `Hello ${ownerContact.customerName}, contacting you from Houseland regarding your property (#${property.code}).`
                      )
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-md hover:brightness-105 transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{t.property.whatsapp}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOwner(ownerContact);
                      setShowOwnerModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-royal-700 bg-royal-800/60 px-2.5 py-2 text-xs font-semibold text-royal-300 hover:text-white transition"
                    title={tr('دەستکاریکردن یان گۆڕینی خاوەن موڵک', 'تعديل أو تغيير المالك', 'Edit or change owner')}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{tr('گۆڕین', 'تغيير', 'Change')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-royal-800/80">
                <p className="text-xs text-royal-400">
                  {tr(
                    'هیچ خاوەن موڵکێک بۆ ئەم موڵکە ئەتاچ نەکراوە.',
                    'لم يتم ربط أي مالك بهذا العقار.',
                    'No owner contact is attached to this property.'
                  )}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOwner(null);
                      setShowOwnerModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gold-500 px-4 py-2 text-xs font-bold text-royal-950 hover:bg-gold-400 transition shadow"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>{tr('ئەتاچ کردنی خاوەن موڵک', 'ربط مالك العقار', 'Attach Owner')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Admin Attach / Edit Owner Modal */}
      {showOwnerModal && (
        <div className="modal-safe-overlay">
          <div className="modal-safe-card w-full max-w-lg rounded-3xl border border-royal-700 bg-gradient-to-b from-royal-900 to-royal-950 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-royal-800 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-gold-400" />
                <h3 className="font-display text-base font-bold text-white">
                  {tr(
                    `ئەتاچ کردنی خاوەنی موڵکی #${property.code}`,
                    `ربط مالك العقار #${property.code}`,
                    `Attach Owner for #${property.code}`
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOwnerModal(false)}
                className="text-royal-400 hover:text-white text-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <OwnerContactPicker
              value={editingOwner}
              onChange={setEditingOwner}
            />

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-royal-800">
              <button
                type="button"
                onClick={() => setShowOwnerModal(false)}
                className="rounded-xl border border-royal-700 px-4 py-2 text-xs font-semibold text-royal-300 hover:text-white"
              >
                {tr('داخستن', 'إغلاق', 'Close')}
              </button>
              <button
                type="button"
                disabled={savingOwner}
                onClick={async () => {
                  setSavingOwner(true);
                  try {
                    const saved = await saveOwnerContact(property.code, editingOwner);
                    setOwnerContact(saved);
                    setShowOwnerModal(false);
                  } finally {
                    setSavingOwner(false);
                  }
                }}
                className="btn-gold text-xs px-5 py-2 font-bold disabled:opacity-50"
              >
                {savingOwner ? tr('تۆمارکردن...', 'جارٍ الحفظ...', 'Saving...') : tr('پاشەکەوتکردن', 'حفظ', 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
