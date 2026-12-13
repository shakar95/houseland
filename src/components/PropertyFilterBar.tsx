import { useEffect, useState } from 'react';
import { Check, Link2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { FilterPopup } from '@/components/FilterPopup';
import { NeighborhoodFilterSelect } from '@/components/NeighborhoodFilterSelect';
import {
  formatFilterListLabel,
  joinFilterList,
  parseFilterList,
  toggleFilterList,
} from '@/lib/filterUtils';
import { useLanguage } from '@/context/LanguageContext';
import { useNeighborhoods, getNeighborhoodLabelByName } from '@/hooks/useNeighborhoods';
import { formatKurdishUsd, fromLocalizedDigits } from '@/lib/format';
import { getPublicSiteOrigin } from '@/lib/brand';
import type { PropertyFilters } from '@/types';

function cleanNumericText(raw: string): string {
  return fromLocalizedDigits(raw).replace(/[^\d.]/g, '');
}

function KurdishPriceHint({ value }: { value?: string }) {
  const n = Number(cleanNumericText(value || ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return (
    <p className="mt-1 text-xs font-semibold text-gold-400">
      {formatKurdishUsd(n)}
    </p>
  );
}

interface Props {
  filters: PropertyFilters;
  onChange: (f: PropertyFilters) => void;
  resultCount?: number;
}

type PopupKey = 'type' | 'neighborhood' | 'price' | 'area';

const types = ['HOUSE', 'APARTMENT', 'VILLA', 'LAND', 'COMMERCIAL', 'SHOP', 'FARM'] as const;
const transactionFilters = ['FOR_SALE', 'FOR_RENT', 'FOR_EXCHANGE'] as const;
const facingDirections = [
  'NORTH',
  'SOUTH',
  'EAST',
  'WEST',
  'NORTH_EAST',
  'NORTH_WEST',
  'SOUTH_EAST',
  'SOUTH_WEST',
] as const;
const floorPresets = ['1', '2', '3', '4', '5', '6+'] as const;
const streetWidthPresets = ['6', '8', '10', '12', '15', '20', '30+'] as const;

type DraftFilters = {
  transactionTypes: string[];
  propertyTypes: string[];
  neighborhoods: string[];
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  floors: string[];
  customFloor: string;
  facings: string[];
  streetWidths: string[];
  minStreetWidth: string;
  maxStreetWidth: string;
};

function toDraft(filters: PropertyFilters): DraftFilters {
  const allFloors = parseFilterList(filters.floor);
  const presetFloorSet = new Set<string>(floorPresets);
  const chipFloors = allFloors.filter((f) => presetFloorSet.has(f));
  const customFloors = allFloors.filter((f) => !presetFloorSet.has(f));

  return {
    transactionTypes: parseFilterList(filters.transactionType),
    propertyTypes: parseFilterList(filters.propertyType),
    neighborhoods: parseFilterList(filters.neighborhood),
    minPrice: filters.minPrice ?? '',
    maxPrice: filters.maxPrice ?? '',
    minArea: filters.minArea ?? '',
    maxArea: filters.maxArea ?? '',
    floors: chipFloors,
    customFloor: customFloors.join(', '),
    facings: parseFilterList(filters.facing),
    streetWidths: parseFilterList(filters.streetWidth),
    minStreetWidth: filters.minStreetWidth ?? '',
    maxStreetWidth: filters.maxStreetWidth ?? '',
  };
}

function FilterPill({
  label,
  active,
  onOpen,
  onClear,
}: {
  label: string;
  active: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { tr } = useLanguage();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`filter-pill ${active ? 'filter-pill-active' : ''}`}
    >
      <span className="filter-pill-label">{label}</span>
      {active ? (
        <span
          role="button"
          tabIndex={0}
          aria-label={tr('سڕینەوە', 'مسح', 'Clear')}
          className="filter-pill-clear"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              onClear();
            }
          }}
        >
          <X className="h-3 w-3" />
        </span>
      ) : (
        <svg
          className="h-2.5 w-2.5 text-royal-400/80 ms-0.5 shrink-0"
          viewBox="0 0 10 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M1 1l4 4 4-4" />
        </svg>
      )}
    </button>
  );
}

export function PropertyFilterBar({ filters, onChange, resultCount }: Props) {
  const { t, enumLabel, lang, formatNum, tr } = useLanguage();
  const { neighborhoods } = useNeighborhoods();
  const [modalOpen, setModalOpen] = useState(false);
  const [popup, setPopup] = useState<PopupKey | null>(null);
  const [draft, setDraft] = useState<DraftFilters>(() => toDraft(filters));
  const [popupTypes, setPopupTypes] = useState<string[]>([]);
  const [popupNeighborhoods, setPopupNeighborhoods] = useState<string[]>([]);
  const [draftMinPrice, setDraftMinPrice] = useState('');
  const [draftMaxPrice, setDraftMaxPrice] = useState('');
  const [draftMinArea, setDraftMinArea] = useState('');
  const [draftMaxArea, setDraftMaxArea] = useState('');
  const [filterCopied, setFilterCopied] = useState(false);

  const copyFilterLink = async () => {
    const q = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'all') q.set(k, v);
    });
    const base = getPublicSiteOrigin();
    const qs = q.toString();
    const url = qs ? `${base}/?${qs}` : `${base}/`;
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
      setFilterCopied(true);
      setTimeout(() => setFilterCopied(false), 2200);
    } catch {
      /* ignore */
    }
  };

  const selectedTypes = parseFilterList(filters.propertyType);
  const selectedNeighborhoods = parseFilterList(filters.neighborhood);
  const selectedTransactions = parseFilterList(filters.transactionType);
  const transactionActive = selectedTransactions.length > 0;
  const typeActive = selectedTypes.length > 0;
  const neighborhoodActive = selectedNeighborhoods.length > 0;
  const priceActive = Boolean(filters.minPrice || filters.maxPrice);
  const areaActive = Boolean(filters.minArea || filters.maxArea);
  const floorActive = Boolean(filters.floor);
  const facingActive = Boolean(filters.facing);
  const streetWidthActive = Boolean(
    filters.streetWidth || filters.minStreetWidth || filters.maxStreetWidth
  );
  const hasSecondaryFilters =
    transactionActive ||
    typeActive ||
    neighborhoodActive ||
    priceActive ||
    areaActive ||
    floorActive ||
    facingActive ||
    streetWidthActive;
  const hasAnyFilter = hasSecondaryFilters || Boolean(filters.code);

  useEffect(() => {
    if (popup === 'type') setPopupTypes(parseFilterList(filters.propertyType));
    if (popup === 'neighborhood') setPopupNeighborhoods(parseFilterList(filters.neighborhood));
    if (popup === 'price') {
      setDraftMinPrice(filters.minPrice ?? '');
      setDraftMaxPrice(filters.maxPrice ?? '');
    }
    if (popup === 'area') {
      setDraftMinArea(filters.minArea ?? '');
      setDraftMaxArea(filters.maxArea ?? '');
    }
  }, [
    popup,
    filters.propertyType,
    filters.neighborhood,
    filters.minPrice,
    filters.maxPrice,
    filters.minArea,
    filters.maxArea,
  ]);

  const setListFilter = (key: 'propertyType' | 'neighborhood' | 'transactionType', values: string[]) => {
    const joined = joinFilterList(values);
    const next = { ...filters };
    if (joined) next[key] = joined;
    else delete next[key];
    onChange(next);
  };

  const setScalar = (key: keyof PropertyFilters, value: string) =>
    onChange({ ...filters, [key]: value });

  const openModal = () => {
    setDraft(toDraft(filters));
    setModalOpen(true);
  };

  /** Apply draft from the large "more filters" modal */
  const applyDraft = () => {
    const next: PropertyFilters = { ...filters };
    const transactionValue = joinFilterList(draft.transactionTypes);
    const typeValue = joinFilterList(draft.propertyTypes);
    const neighborhoodValue = joinFilterList(draft.neighborhoods);
    if (transactionValue) next.transactionType = transactionValue;
    else delete next.transactionType;
    if (typeValue) next.propertyType = typeValue;
    else delete next.propertyType;
    if (neighborhoodValue) next.neighborhood = neighborhoodValue;
    else delete next.neighborhood;
    next.minPrice = draft.minPrice;
    next.maxPrice = draft.maxPrice;
    next.minArea = draft.minArea;
    next.maxArea = draft.maxArea;

    // Floors
    const floorList = [...draft.floors];
    const custom = draft.customFloor.trim();
    if (custom && !floorList.includes(custom)) {
      floorList.push(custom);
    }
    const floorValue = joinFilterList(floorList);
    if (floorValue) next.floor = floorValue;
    else delete next.floor;

    // Facing
    const facingValue = joinFilterList(draft.facings);
    if (facingValue) next.facing = facingValue;
    else delete next.facing;

    // Street width
    const streetWidthValue = joinFilterList(draft.streetWidths);
    if (streetWidthValue) next.streetWidth = streetWidthValue;
    else delete next.streetWidth;
    if (draft.minStreetWidth) next.minStreetWidth = draft.minStreetWidth;
    else delete next.minStreetWidth;
    if (draft.maxStreetWidth) next.maxStreetWidth = draft.maxStreetWidth;
    else delete next.maxStreetWidth;

    onChange(next);
    setModalOpen(false);
  };

  const clearDraft = () => {
    setDraft({
      transactionTypes: [],
      propertyTypes: [],
      neighborhoods: [],
      minPrice: '',
      maxPrice: '',
      minArea: '',
      maxArea: '',
      floors: [],
      customFloor: '',
      facings: [],
      streetWidths: [],
      minStreetWidth: '',
      maxStreetWidth: '',
    });
  };

  const clearAllFilters = () => {
    onChange({
      code: '',
      transactionType: undefined,
      propertyType: undefined,
      neighborhood: undefined,
      minPrice: '',
      maxPrice: '',
      minArea: '',
      maxArea: '',
      floor: undefined,
      facing: undefined,
      streetWidth: undefined,
      minStreetWidth: undefined,
      maxStreetWidth: undefined,
    });
  };

  // ——— Popup commit handlers (apply on outside-click) ———
  const commitTypes = () => {
    setListFilter('propertyType', popupTypes);
    setPopup(null);
  };

  const commitNeighborhoods = () => {
    setListFilter('neighborhood', popupNeighborhoods);
    setPopup(null);
  };

  const commitPrice = () => {
    onChange({ ...filters, minPrice: draftMinPrice, maxPrice: draftMaxPrice });
    setPopup(null);
  };

  const commitArea = () => {
    onChange({ ...filters, minArea: draftMinArea, maxArea: draftMaxArea });
    setPopup(null);
  };

  const typeLabel = formatFilterListLabel(selectedTypes, t.filters.type, enumLabel);
  const neighborhoodLabel = formatFilterListLabel(
    selectedNeighborhoods,
    t.filters.neighborhood,
    (name) => getNeighborhoodLabelByName(name, neighborhoods, lang),
  );
  const priceLabel = priceActive
    ? `${formatNum(Number(filters.minPrice) || 0)}, ${filters.maxPrice ? formatNum(Number(filters.maxPrice)) : '∞'}`
    : t.filters.priceShort;
  const areaLabel = areaActive
    ? `${formatNum(Number(filters.minArea) || 0)}, ${filters.maxArea ? formatNum(Number(filters.maxArea)) : '∞'} m²`
    : t.filters.areaShort;

  return (
    <div className="filter-bar">
      <div className="filter-bar-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-royal-400" />
          <input
            type="search"
            className="filter-search ps-8 pe-7"
            placeholder={t.app.searchPlaceholder}
            value={filters.code ?? ''}
            onChange={(e) => setScalar('code', e.target.value)}
          />
          {filters.code && (
            <button
              type="button"
              onClick={() => setScalar('code', '')}
              className="absolute end-2 top-1/2 -translate-y-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-royal-800 text-royal-300 hover:bg-royal-700 hover:text-white"
              aria-label={tr('سڕینەوە', 'مسح', 'Clear')}
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </div>

        {/* Reset all filters icon button */}
        {hasAnyFilter && (
          <button
            type="button"
            onClick={clearAllFilters}
            aria-label={t.app.clearFilters}
            className="filter-reset-btn"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={openModal}
          className={`filter-toggle ${hasSecondaryFilters ? 'filter-toggle-active' : ''}`}
          aria-expanded={modalOpen}
          aria-label={t.app.moreFilters}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="filter-pills">
        <FilterPill
          label={typeLabel}
          active={typeActive}
          onOpen={() => setPopup('type')}
          onClear={() => setListFilter('propertyType', [])}
        />
        <FilterPill
          label={priceLabel}
          active={priceActive}
          onOpen={() => setPopup('price')}
          onClear={() => onChange({ ...filters, minPrice: '', maxPrice: '' })}
        />
        <FilterPill
          label={areaLabel}
          active={areaActive}
          onOpen={() => setPopup('area')}
          onClear={() => onChange({ ...filters, minArea: '', maxArea: '' })}
        />
        <FilterPill
          label={neighborhoodLabel}
          active={neighborhoodActive}
          onOpen={() => setPopup('neighborhood')}
          onClear={() => setListFilter('neighborhood', [])}
        />
      </div>

      {/* Type popup */}
      <FilterPopup
        open={popup === 'type'}
        onClose={() => setPopup(null)}
        onCommit={commitTypes}
        onClear={() => {
          setPopupTypes([]);
          setListFilter('propertyType', []);
          setPopup(null);
        }}
        title={t.filters.type}
      >
        <div className="filter-popup-list">
          {types.map((type) => (
            <button
              key={type}
              type="button"
              className={`filter-popup-option ${popupTypes.includes(type) ? 'filter-popup-option-active' : ''}`}
              onClick={() => setPopupTypes((prev) => toggleFilterList(prev, type))}
            >
              {enumLabel(type)}
            </button>
          ))}
        </div>
      </FilterPopup>

      {/* Neighborhood popup */}
      <FilterPopup
        open={popup === 'neighborhood'}
        onClose={() => setPopup(null)}
        onCommit={commitNeighborhoods}
        onClear={() => {
          setPopupNeighborhoods([]);
          setListFilter('neighborhood', []);
          setPopup(null);
        }}
        title={t.filters.neighborhood}
      >
        <NeighborhoodFilterSelect value={popupNeighborhoods} onChange={setPopupNeighborhoods} inline={true} />
      </FilterPopup>

      {/* Price popup */}
      <FilterPopup
        open={popup === 'price'}
        onClose={() => setPopup(null)}
        onCommit={commitPrice}
        onClear={() => {
          setDraftMinPrice('');
          setDraftMaxPrice('');
          onChange({ ...filters, minPrice: '', maxPrice: '' });
          setPopup(null);
        }}
        title={t.filters.priceShort}
      >
        <div className="filter-popup-form">
          <label className="filter-label">{t.filters.minPrice}</label>
          <input
            type="text"
            inputMode="decimal"
            className="input-app dir-ltr"
            placeholder="0"
            value={draftMinPrice}
            onChange={(e) => setDraftMinPrice(cleanNumericText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPrice();
            }}
          />
          <KurdishPriceHint value={draftMinPrice} />

          <label className="filter-label mt-3">{t.filters.maxPrice}</label>
          <input
            type="text"
            inputMode="decimal"
            className="input-app dir-ltr"
            placeholder="∞"
            value={draftMaxPrice}
            onChange={(e) => setDraftMaxPrice(cleanNumericText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitPrice();
            }}
          />
          <KurdishPriceHint value={draftMaxPrice} />
        </div>
      </FilterPopup>

      {/* Area popup */}
      <FilterPopup
        open={popup === 'area'}
        onClose={() => setPopup(null)}
        onCommit={commitArea}
        onClear={() => {
          setDraftMinArea('');
          setDraftMaxArea('');
          onChange({ ...filters, minArea: '', maxArea: '' });
          setPopup(null);
        }}
        title={t.filters.areaShort}
      >
        <div className="filter-popup-form">
          <label className="filter-label">{t.filters.minArea}</label>
          <input
            type="text"
            inputMode="decimal"
            className="input-app dir-ltr"
            placeholder="0"
            value={draftMinArea}
            onChange={(e) => setDraftMinArea(cleanNumericText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitArea();
            }}
          />
          <label className="filter-label mt-3">{t.filters.maxArea}</label>
          <input
            type="text"
            inputMode="decimal"
            className="input-app dir-ltr"
            placeholder="∞"
            value={draftMaxArea}
            onChange={(e) => setDraftMaxArea(cleanNumericText(e.target.value))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitArea();
            }}
          />
        </div>
      </FilterPopup>

      {/* Large "more filters" modal — still has explicit apply/clear buttons */}
      <FilterPopup
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCommit={applyDraft}
        title={t.app.moreFilters}
        size="large"
      >
        <div className="filter-sheet">
          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.transaction}</h4>
            <div className="filter-sheet-chips">
              {transactionFilters.map((tx) => (
                <button
                  key={tx}
                  type="button"
                  className={`filter-chip ${draft.transactionTypes.includes(tx) ? 'filter-chip-active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      transactionTypes: toggleFilterList(prev.transactionTypes, tx),
                    }))
                  }
                >
                  {enumLabel(tx)}
                </button>
              ))}
            </div>
          </section>

          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.type}</h4>
            <div className="filter-sheet-chips">
              {types.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`filter-chip ${draft.propertyTypes.includes(type) ? 'filter-chip-active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      propertyTypes: toggleFilterList(prev.propertyTypes, type),
                    }))
                  }
                >
                  {enumLabel(type)}
                </button>
              ))}
            </div>
          </section>

          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.neighborhood}</h4>
            <NeighborhoodFilterSelect
              value={draft.neighborhoods}
              onChange={(neighborhoods) => setDraft((prev) => ({ ...prev, neighborhoods }))}
            />
          </section>

          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.priceShort}</h4>
            <div className="filter-sheet-range">
              <div>
                <label className="filter-label">{t.filters.minPrice}</label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-app dir-ltr"
                  placeholder="0"
                  value={draft.minPrice}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, minPrice: cleanNumericText(e.target.value) }))
                  }
                />
                <KurdishPriceHint value={draft.minPrice} />
              </div>
              <div>
                <label className="filter-label">{t.filters.maxPrice}</label>
                <input
                  type="text"
                  inputMode="decimal"
                  className="input-app dir-ltr"
                  placeholder="∞"
                  value={draft.maxPrice}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, maxPrice: cleanNumericText(e.target.value) }))
                  }
                />
                <KurdishPriceHint value={draft.maxPrice} />
              </div>
            </div>
          </section>

          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.areaShort}</h4>
            <div className="filter-sheet-range">
              <div>
                <label className="filter-label">{t.filters.minArea}</label>
                <input
                  type="number"
                  className="input-app"
                  placeholder="0"
                  value={draft.minArea}
                  onChange={(e) => setDraft((prev) => ({ ...prev, minArea: e.target.value }))}
                />
              </div>
              <div>
                <label className="filter-label">{t.filters.maxArea}</label>
                <input
                  type="number"
                  className="input-app"
                  placeholder="∞"
                  value={draft.maxArea}
                  onChange={(e) => setDraft((prev) => ({ ...prev, maxArea: e.target.value }))}
                />
              </div>
            </div>
          </section>

          {/* 1. بەپێی نهۆم (Floor / Stories) */}
          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.floor}</h4>
            <div className="filter-sheet-chips">
              {floorPresets.map((fl) => (
                <button
                  key={fl}
                  type="button"
                  className={`filter-chip ${draft.floors.includes(fl) ? 'filter-chip-active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      floors: toggleFilterList(prev.floors, fl),
                    }))
                  }
                >
                  {formatNum(Number(fl.replace('+', '')) || 0)}
                  {fl.includes('+') ? '+' : ''}
                </button>
              ))}
            </div>
            <div className="mt-2">
              <input
                type="number"
                className="input-app"
                placeholder={t.filters.specificFloorPlaceholder}
                value={draft.customFloor}
                onChange={(e) => setDraft((prev) => ({ ...prev, customFloor: e.target.value }))}
              />
            </div>
          </section>

          {/* 2. بەپێی ڕوو (Facing / Direction) */}
          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.facing}</h4>
            <div className="filter-sheet-chips">
              {facingDirections.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  className={`filter-chip ${draft.facings.includes(dir) ? 'filter-chip-active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      facings: toggleFilterList(prev.facings, dir),
                    }))
                  }
                >
                  {enumLabel(dir)}
                </button>
              ))}
            </div>
          </section>

          {/* 3. کۆڵانی چەند مەتری (Street Width) */}
          <section className="filter-sheet-section">
            <h4 className="filter-sheet-heading">{t.filters.streetWidth}</h4>
            <div className="filter-sheet-chips mb-2">
              {streetWidthPresets.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className={`filter-chip ${draft.streetWidths.includes(sw) ? 'filter-chip-active' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      streetWidths: toggleFilterList(prev.streetWidths, sw),
                    }))
                  }
                >
                  {formatNum(Number(sw.replace('+', '')) || 0)}
                  {sw.includes('+') ? '+' : ''} {t.filters.meterShort}
                </button>
              ))}
            </div>
            <div className="filter-sheet-range">
              <div>
                <label className="filter-label">{t.filters.minStreetWidth}</label>
                <input
                  type="number"
                  className="input-app"
                  placeholder="0"
                  value={draft.minStreetWidth}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, minStreetWidth: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="filter-label">{t.filters.maxStreetWidth}</label>
                <input
                  type="number"
                  className="input-app"
                  placeholder="∞"
                  value={draft.maxStreetWidth}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, maxStreetWidth: e.target.value }))
                  }
                />
              </div>
            </div>
          </section>

          <div className="filter-sheet-actions">
            <button type="button" onClick={clearDraft} className="btn-outline-gold flex-1 text-sm">
              {t.app.clearFilters}
            </button>
            <button type="button" onClick={applyDraft} className="btn-gold flex-1 text-sm">
              {t.filters.apply}
            </button>
          </div>
        </div>
      </FilterPopup>

      {resultCount !== undefined && (
        <div className="filter-count flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-400 shadow-sm shadow-gold-400/50" />
            <span>
              <strong className="font-semibold text-white">{formatNum(resultCount)}</strong> {t.app.results}
            </span>
          </span>

          {hasAnyFilter && (
            <button
              type="button"
              onClick={copyFilterLink}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition active:scale-95 ${
                filterCopied
                  ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-300'
                  : 'border-royal-700/80 bg-royal-900/80 text-royal-200 hover:border-gold-500/40 hover:text-gold-300'
              }`}
              title={tr('کۆپیکردنی لینکی فلتەر', 'نسخ رابط الفلتر', 'Copy filter link')}
            >
              {filterCopied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>{tr('کۆپی کرا', 'تم النسخ', 'Copied')}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3 w-3 text-gold-400" />
                  <span>{tr('کۆپی فلتەر', 'نسخ الفلتر', 'Copy filter')}</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
