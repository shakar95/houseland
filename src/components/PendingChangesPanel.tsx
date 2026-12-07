import { Sparkles, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import type { PendingChangesPayload } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { formatPrice } from '@/lib/format';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';

const FIELD_LABELS: Record<string, { ku: string; ar: string; en: string }> = {
  title: { ku: 'ناونیشان', ar: 'العنوان', en: 'Title' },
  description: { ku: 'وەسف', ar: 'الوصف', en: 'Description' },
  propertyType: { ku: 'جۆری موڵک', ar: 'نوع العقار', en: 'Property Type' },
  transactionType: { ku: 'جۆری مامەڵە', ar: 'نوع المعاملة', en: 'Transaction' },
  areaSqm: { ku: 'ڕووبەر (م²)', ar: 'المساحة (م²)', en: 'Area (m²)' },
  price: { ku: 'نرخ', ar: 'السعر', en: 'Price' },
  currency: { ku: 'دراو', ar: 'العملة', en: 'Currency' },
  neighborhood: { ku: 'گەڕەک', ar: 'الحي', en: 'Neighborhood' },
  frontageMeters: { ku: 'پێش (م)', ar: 'الواجهة (م)', en: 'Frontage (m)' },
  streetWidth: { ku: 'پانی کۆڵان (م)', ar: 'عرض الشارع (م)', en: 'Street Width (m)' },
  streetWidth2: { ku: 'پانی کۆڵانی ٢ (م)', ar: 'عرض الشارع ٢ (م)', en: 'Street Width 2 (m)' },
  isCorner: { ku: 'ڕوکن', ar: 'ركن', en: 'Corner' },
  nearestLandmark: { ku: 'نزیکترین نیشانە', ar: 'أقرب معلم', en: 'Nearest Landmark' },
  dimensions: { ku: 'ڕەهەندەکان', ar: 'الأبعاد', en: 'Dimensions' },
  floors: { ku: 'نهۆم', ar: 'الطوابق', en: 'Floors' },
  bedrooms: { ku: 'ژووری نووستن', ar: 'غرف النوم', en: 'Bedrooms' },
  bathrooms: { ku: 'گەرماو', ar: 'الحمامات', en: 'Bathrooms' },
  facing: { ku: 'ئاراستە', ar: 'الواجهة', en: 'Facing' },
  videoLink: { ku: 'لینکی ڤیدیۆ', ar: 'رابط الفيديو', en: 'Video Link' },
  images: { ku: 'وێنەکان', ar: 'الصور', en: 'Images' },
};

export function PendingChangesPanel({
  pendingChanges,
  currency = 'USD',
  onApprove,
  approving = false,
  compact = false,
}: {
  pendingChanges?: PendingChangesPayload | null;
  currency?: string;
  onApprove?: () => void;
  approving?: boolean;
  compact?: boolean;
}) {
  const { lang, rtl, enumLabel } = useLanguage();
  const { neighborhoods } = useNeighborhoods();

  if (!pendingChanges || !pendingChanges.changes) return null;
  const entries = Object.entries(pendingChanges.changes).filter(([field]) => field !== 'title');
  if (entries.length === 0) return null;

  const Arrow = rtl ? ArrowLeft : ArrowRight;

  const formatVal = (field: string, value: unknown): string => {
    if (value === null || value === undefined || value === '') return '—';
    if (field === 'price' && typeof value === 'number') {
      return formatPrice(value, currency, lang);
    }
    if (field === 'propertyType' || field === 'transactionType' || field === 'facing') {
      return enumLabel(String(value));
    }
    if (field === 'neighborhood') {
      return getNeighborhoodLabelByName(String(value), neighborhoods, lang);
    }
    if (field === 'isCorner') {
      return value ? 'بەڵێ' : 'نەخێر';
    }
    if (field === 'images' && Array.isArray(value)) {
      return `${value.length} وێنە`;
    }
    return String(value);
  };

  return (
    <div
      className={`rounded-2xl border border-amber-500/45 bg-gradient-to-br from-amber-500/12 via-royal-950/90 to-amber-950/20 shadow-lg ${
        compact ? 'p-3.5 space-y-2.5' : 'p-4 sm:p-5 space-y-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/35">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-amber-200">
              گۆڕانکارییەکان لە چاوەڕوانی پەسەندکردندان ({entries.length})
            </h4>
            <p className="text-[11px] text-amber-300/75">
              خاوەنی موڵکەکە ئەم زانیارییانەی دەستکاری کردووە — پاش پەسەندکردن پۆستەکە تازە دەبێتەوە و دەچێتە سەرەوە.
            </p>
          </div>
        </div>

        {onApprove && (
          <button
            type="button"
            disabled={approving}
            onClick={onApprove}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-royal-950 shadow-md transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{approving ? 'پەسەند دەکرێت...' : 'پەسەندکردن و هێنانە سەرەوە'}</span>
          </button>
        )}
      </div>

      <div className="space-y-2">
        {entries.map(([field, diff]) => {
          const labelObj = FIELD_LABELS[field];
          const label = labelObj ? labelObj[lang] || labelObj.ku : field;
          const beforeStr = formatVal(field, diff.before);
          const afterStr = formatVal(field, diff.after);

          return (
            <div
              key={field}
              className="rounded-xl border border-amber-500/25 bg-royal-950/75 px-3 py-2.5 text-xs"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  {label}
                </span>
                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  گۆڕدراوە
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
                <div className="flex-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-red-200/90 line-through break-words whitespace-pre-wrap">
                  {beforeStr}
                </div>
                <Arrow className="h-3.5 w-3.5 shrink-0 text-amber-400 hidden sm:block" />
                <div className="flex-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 font-semibold text-emerald-200 break-words whitespace-pre-wrap">
                  {afterStr}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
