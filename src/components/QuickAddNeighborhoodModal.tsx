import { useState } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Plus, X } from 'lucide-react';
import { api } from '@/lib/api';
import { DEFAULT_CITY_ID } from '@/lib/cities';
import { useLanguage } from '@/context/LanguageContext';
import { appendNeighborhoodToCache, type Neighborhood } from '@/hooks/useNeighborhoods';

const SULAY_CENTER: [number, number] = [35.556, 45.432];

const pinIcon = L.divIcon({
  className: 'custom-gold-marker bg-transparent border-none',
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#d4a017" stroke="#1e3270" stroke-width="1.5" class="w-10 h-10 drop-shadow-[0_4px_4px_rgba(0,0,0,0.5)]"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3" fill="#1e3270"/></svg>`,
  iconSize: [40, 40],
  iconAnchor: [20, 40],
});

function PinHandler({
  position,
  onPick,
}: {
  position: [number, number];
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });

  return (
    <Marker
      position={position}
      icon={pinIcon}
      draggable
      eventHandlers={{
        dragend: (e) => {
          const { lat, lng } = e.target.getLatLng();
          onPick(lat, lng);
        },
      }}
    />
  );
}

interface Props {
  initialQuery?: string;
  onClose: () => void;
  onCreated: (neighborhood: Neighborhood) => void;
}

export function QuickAddNeighborhoodModal({ initialQuery = '', onClose, onCreated }: Props) {
  const { lang } = useLanguage();
  const trimmed = initialQuery.trim();

  const [nameKu, setNameKu] = useState(lang === 'ku' ? trimmed : '');
  const [nameAr, setNameAr] = useState(lang === 'ar' ? trimmed : '');
  const [nameEn, setNameEn] = useState(lang === 'en' ? trimmed : '');
  const [latitude, setLatitude] = useState<number>(SULAY_CENTER[0]);
  const [longitude, setLongitude] = useState<number>(SULAY_CENTER[1]);
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const labels =
    lang === 'en'
      ? {
          title: 'Add New Neighborhood',
          ku: 'Kurdish Name',
          ar: 'Arabic Name',
          en: 'English Name',
          kuPlaceholder: 'e.g. ئازادی',
          arPlaceholder: 'e.g. آزادي',
          enPlaceholder: 'e.g. Azadi',
          mapLabel: 'Pin Neighborhood Location on Map',
          mapHint: 'Click on the map or drag the pin to set the neighborhood location.',
          pinRequired: 'Please tap the map or drag the pin to confirm the location.',
          nameRequired: 'Please enter the neighborhood name in all three languages.',
          cancel: 'Cancel',
          save: 'Add Neighborhood',
          saving: 'Adding...',
        }
      : lang === 'ar'
        ? {
            title: 'إضافة حي جديد',
            ku: 'الاسم بالكردية',
            ar: 'الاسم بالعربية',
            en: 'الاسم بالإنجليزية',
            kuPlaceholder: 'مثال: ئازادی',
            arPlaceholder: 'مثال: آزادي',
            enPlaceholder: 'مثال: Azadi',
            mapLabel: 'تحديد موقع الحي على الخريطة',
            mapHint: 'انقر على الخريطة أو اسحب الدبوس لتحديد موقع الحي.',
            pinRequired: 'يرجى النقر على الخريطة أو تحريك الدبوس لتحديد الموقع.',
            nameRequired: 'يرجى إدخال اسم الحي باللغات الثلاث.',
            cancel: 'إلغاء',
            save: 'إضافة الحي',
            saving: 'جارٍ الإضافة...',
          }
        : {
            title: 'زیادکردنی گەڕەکی نوێ',
            ku: 'ناو بە کوردی',
            ar: 'ناو بە عەرەبی',
            en: 'ناو بە ئینگلیزی',
            kuPlaceholder: 'نموونە: ئازادی',
            arPlaceholder: 'نموونە: آزادي',
            enPlaceholder: 'نموونە: Azadi',
            mapLabel: 'دیاریکردنی شوێنی گەڕەک لەسەر نەخشە',
            mapHint: 'کلیک لەسەر نەخشەکە بکە یان پینەکە بجوڵێنە بۆ دیاریکردنی شوێنی گەڕەکەکە.',
            pinRequired: 'تکایە شوێنی گەڕەکەکە لەسەر نەخشەکە پین بکە.',
            nameRequired: 'تکایە ناوی گەڕەکەکە بە هەر سێ زمانەکە بنووسە.',
            cancel: 'پاشگەزبوونەوە',
            save: 'زیادکردنی گەڕەک',
            saving: 'زیاد دەکرێت...',
          };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setError('');

    const ku = nameKu.trim();
    const ar = nameAr.trim();
    const en = nameEn.trim();

    if (!ku || !ar || !en) {
      setError(labels.nameRequired);
      return;
    }

    if (!pinned) {
      setError(labels.pinRequired);
      return;
    }

    setSaving(true);
    try {
      const created = await api.post<Neighborhood>('/api/admin/neighborhoods', {
        name: ku,
        city: DEFAULT_CITY_ID,
        nameKu: ku,
        nameAr: ar,
        nameEn: en,
        latitude,
        longitude,
        aliases: [],
      });
      appendNeighborhoodToCache(created);
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add neighborhood');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="modal-safe-overlay z-[100]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-safe-card w-full max-w-lg rounded-2xl border border-royal-700 bg-royal-950 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-royal-800 pb-3">
          <div className="flex items-center gap-2 text-gold-400">
            <MapPin className="h-5 w-5" />
            <h2 className="text-lg font-bold">{labels.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg p-1.5 text-royal-400 hover:bg-royal-800 hover:text-white"
            aria-label={labels.cancel}
            data-close-modal
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-royal-300">
              {labels.ku} <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              dir="rtl"
              className="input-luxury w-full text-sm"
              placeholder={labels.kuPlaceholder}
              value={nameKu}
              onChange={(e) => setNameKu(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-royal-300">
              {labels.ar} <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              dir="rtl"
              className="input-luxury w-full text-sm"
              placeholder={labels.arPlaceholder}
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-royal-300">
              {labels.en} <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              dir="ltr"
              className="input-luxury w-full text-sm"
              placeholder={labels.enPlaceholder}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-royal-300">
              {labels.mapLabel} <span className="text-red-400">*</span>
            </label>
            <span className="font-mono text-[11px] text-gold-400/90" dir="ltr">
              {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
          </div>
          <div className="h-64 w-full overflow-hidden rounded-xl border border-royal-700">
            <MapContainer
              center={SULAY_CENTER}
              zoom={13}
              className="h-full w-full"
              scrollWheelZoom
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <PinHandler
                position={[latitude, longitude]}
                onPick={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                  setPinned(true);
                  if (error === labels.pinRequired) setError('');
                }}
              />
            </MapContainer>
          </div>
          <p className="mt-1.5 text-xs text-royal-400">{labels.mapHint}</p>
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="btn-outline px-4 py-2 text-sm"
          >
            {labels.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-gold flex items-center gap-1.5 px-5 py-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            {saving ? labels.saving : labels.save}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
