import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Search } from 'lucide-react';
import {
  useNeighborhoods,
  getNeighborhoodLabel,
  getNeighborhoodLabelByName,
  type Neighborhood,
} from '@/hooks/useNeighborhoods';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { QuickAddNeighborhoodModal } from './QuickAddNeighborhoodModal';

type Props = {
  value: string;
  onChange: (next: string, neighborhood?: Neighborhood) => void;
  placeholder?: string;
  className?: string;
  allowAdd?: boolean;
};

export function NeighborhoodSingleSelect({
  value,
  onChange,
  placeholder,
  className = '',
  allowAdd = false,
}: Props) {
  const { t, lang } = useLanguage();
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addInitialQuery, setAddInitialQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  const canAddNeighborhood =
    allowAdd && (profile?.role === 'ADMIN' || profile?.role === 'STAFF');

  const { neighborhoods, error } = useNeighborhoods();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q
      ? neighborhoods
      : neighborhoods.filter((n) => {
          const label = getNeighborhoodLabel(n, lang).toLowerCase();
          return (
            label.includes(q) ||
            n.name.toLowerCase().includes(q) ||
            (n.nameKu || '').toLowerCase().includes(q) ||
            (n.nameEn || '').toLowerCase().includes(q) ||
            (n.nameAr || '').toLowerCase().includes(q)
          );
        });

    return [...list].sort((a, b) => {
      return getNeighborhoodLabel(a, lang).localeCompare(getNeighborhoodLabel(b, lang), 'ku');
    });
  }, [search, neighborhoods, lang]);

  const triggerLabel = value && value !== 'all'
    ? getNeighborhoodLabelByName(value, neighborhoods, lang)
    : placeholder || t.filters.selectNeighborhood;

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setSearch('');
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const select = (name: string, item?: Neighborhood) => {
    onChange(name, item);
    setOpen(false);
    setSearch('');
  };

  const addButtonLabel =
    lang === 'en'
      ? search.trim()
        ? `Add "${search.trim()}"`
        : 'Add new neighborhood'
      : lang === 'ar'
        ? search.trim()
          ? `إضافة «${search.trim()}»`
          : 'إضافة حي جديد'
        : search.trim()
          ? `زیادکردنی «${search.trim()}»`
          : 'زیادکردنی گەڕەکی نوێ';

  return (
    <div ref={rootRef} className={`neighborhood-select ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`neighborhood-select-trigger ${open ? 'neighborhood-select-trigger-open' : ''} ${className.includes('input-luxury') ? 'h-11 w-full text-start px-3 bg-royal-800/50 border border-royal-700/50 rounded-xl' : ''}`}
      >
        <span className="neighborhood-select-trigger-label truncate">{triggerLabel}</span>
        <ChevronDown className={`neighborhood-select-chevron ${open ? 'neighborhood-select-chevron-open' : ''}`} />
      </button>

      {open && (
        <div className="neighborhood-select-panel z-50">
          <div className="neighborhood-select-search-wrap">
            <Search className="neighborhood-select-search-icon" />
            <input
              type="search"
              className="neighborhood-select-search"
              placeholder={t.filters.searchNeighborhood}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>

          <div className="neighborhood-select-box" role="listbox">
            {error ? (
              <p className="p-3 text-sm text-red-500 bg-red-50 dark:bg-red-900/20 text-center rounded-md m-2">
                {error}
              </p>
            ) : (
              <>
                {placeholder && (
                  <button
                    type="button"
                    role="option"
                    aria-selected={!value || value === 'all'}
                    className={`neighborhood-select-option ${(!value || value === 'all') ? 'neighborhood-select-option-active' : ''}`}
                    onClick={() => select(placeholder === t.filters.allAreas ? 'all' : '')}
                  >
                    {placeholder}
                  </button>
                )}
                {filtered.length === 0 ? (
                  <p className="neighborhood-select-empty">{t.filters.noNeighborhoodMatch}</p>
                ) : (
                  filtered.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      role="option"
                      aria-selected={value === n.name}
                      className={`neighborhood-select-option ${value === n.name ? 'neighborhood-select-option-active' : ''}`}
                      onClick={() => select(n.name, n)}
                    >
                      {getNeighborhoodLabel(n, lang)}
                    </button>
                  ))
                )}
                {canAddNeighborhood && (
                  <button
                    type="button"
                    className="neighborhood-select-option mt-1 flex items-center gap-2 border-t border-royal-700/60 font-semibold text-gold-400 hover:bg-gold-500/10 hover:text-gold-300"
                    onClick={() => {
                      setAddInitialQuery(search.trim());
                      setOpen(false);
                      setSearch('');
                      setShowAddModal(true);
                    }}
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    <span className="truncate">{addButtonLabel}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {showAddModal && (
        <QuickAddNeighborhoodModal
          initialQuery={addInitialQuery}
          onClose={() => setShowAddModal(false)}
          onCreated={(created) => {
            setShowAddModal(false);
            select(created.name, created);
          }}
        />
      )}
    </div>
  );
}
