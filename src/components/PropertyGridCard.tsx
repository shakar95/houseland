import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Images, Play, RefreshCw } from 'lucide-react';
import type { Property } from '@/types';
import { formatPrice } from '@/lib/format';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { api, clearApiCache } from '@/lib/api';
import { prefetchPropertyVideo } from '@/lib/videoPrefetch';
import { resolveThumbnailUrl, FALLBACK_PROPERTY_IMAGE, isRealVideoUrl } from '@/lib/media';

export function PropertyGridCard({ property }: { property: Property }) {
  const { enumLabel, propertyTitle, lang, tr } = useLanguage();
  const { profile } = useAuth();
  const isStaff = profile?.role === 'ADMIN' || profile?.role === 'STAFF';
  const rootRef = useRef<HTMLAnchorElement>(null);
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [bumping, setBumping] = useState(false);
  const [bumped, setBumped] = useState(false);

  const rawImg = property.images?.[0] || property.thumbnailUrl;
  const img = resolveThumbnailUrl(rawImg, property.videoLink);
  const title = propertyTitle(property.code, property.title);
  const hasMultipleImages = (property.imageCount ?? property.images?.filter(Boolean).length ?? 0) > 1;
  const hasVideo = isRealVideoUrl(property.videoLink);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || !hasVideo || !property.videoLink) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          void prefetchPropertyVideo(property.videoLink);
          // Warm the poster image too
          const pre = new Image();
          pre.referrerPolicy = 'no-referrer';
          pre.src = img;
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasVideo, property.videoLink, img]);

  const prefetchDetail = () => {
    if (hasVideo) void prefetchPropertyVideo(property.videoLink);
    void api
      .get(`/api/properties/${property.code}`, {
        auth: Boolean(profile),
        cacheMs: 20_000,
      })
      .catch(() => {});
  };

  return (
    <Link
      ref={rootRef}
      to={`/property/${property.code}`}
      state={{ previewProperty: property }}
      className="property-grid-tile group"
      aria-label={title}
      onMouseEnter={prefetchDetail}
      onTouchStart={prefetchDetail}
    >
      <img
        src={imgError ? FALLBACK_PROPERTY_IMAGE : img}
        alt=""
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setImgLoaded(true)}
        onError={() => {
          if (!imgError) setImgError(true);
        }}
        className={`transition-opacity duration-300 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
      <div className="property-grid-tile-overlay" />
      {isStaff && (
        <button
          type="button"
          disabled={bumping}
          title={tr('نوێکردنەوە (هێنانە سەرەوە)', 'تحديث (رفع للأعلى)', 'Renew (Bump to top)')}
          onClick={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (bumping) return;
            setBumping(true);
            try {
              await api.post(`/api/properties/${property.id}/bump`, {});
              clearApiCache('/api/properties');
              setBumped(true);
              setTimeout(() => setBumped(false), 2500);
            } finally {
              setBumping(false);
            }
          }}
          className={`absolute top-2 start-2 z-20 inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold backdrop-blur-md transition active:scale-95 ${
            bumped
              ? 'border-emerald-400/60 bg-emerald-500/85 text-white'
              : 'border-gold-400/50 bg-royal-950/75 text-gold-300 hover:bg-gold-500 hover:text-royal-950'
          }`}
        >
          {bumped ? (
            <>
              <Check className="h-3 w-3" />
              <span>{tr('نوێکرایەوە', 'تم التحديث', 'Renewed')}</span>
            </>
          ) : (
            <>
              <RefreshCw className={`h-3 w-3 ${bumping ? 'animate-spin' : ''}`} />
              <span>{tr('نوێکردنەوە', 'تحديث', 'Renew')}</span>
            </>
          )}
        </button>
      )}
      {hasVideo && (
        <span className="property-grid-tile-play" aria-hidden="true">
          <Play className="h-4 w-4 fill-current translate-x-0.5 rtl:-translate-x-0.5" />
        </span>
      )}
      {hasMultipleImages && (
        <span className="property-grid-tile-multi" aria-hidden="true">
          <Images className="h-3 w-3" />
        </span>
      )}
      <span className="property-grid-tile-type">
        {enumLabel(property.propertyType)} · {enumLabel(property.transactionType)}
      </span>
      <div className="property-grid-tile-meta">
        <span className="property-grid-tile-price">{formatPrice(property.price, property.currency, lang)}</span>
        <span className="property-grid-tile-code">#{property.code}</span>
      </div>
    </Link>
  );
}
