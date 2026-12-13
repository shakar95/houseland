import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

type FilterPopupProps = {
  open: boolean;
  /** Called when the popup should close WITHOUT committing (X button or Escape key). */
  onClose: () => void;
  /** Called when the backdrop is clicked or Apply (✓) is pressed — commit + close. */
  onCommit?: () => void;
  /** Optional reset/clear action for this specific filter. */
  onClear?: () => void;
  /** Show the bottom ✓ / ✕ / Reset action bar (defaults to true for default popups, false for large). */
  showActions?: boolean;
  title: string;
  children: ReactNode;
  size?: 'default' | 'large';
};

export function FilterPopup({
  open,
  onClose,
  onCommit,
  onClear,
  showActions,
  title,
  children,
  size = 'default',
}: FilterPopupProps) {
  const { t, tr } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);

  const close = useCallback(() => onClose(), [onClose]);
  const commit = useCallback(() => (onCommit ?? onClose)(), [onCommit, onClose]);
  const shouldShowFooter = showActions ?? (size !== 'large' && Boolean(onCommit));

  useEffect(() => {
    if (open) {
      setVisible(true);
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setActive(true));
      });
      return () => cancelAnimationFrame(frame);
    }
    setActive(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  const onTransitionEnd = () => {
    if (!active) setVisible(false);
  };

  if (!visible) return null;

  return createPortal(
    <div className="filter-popup-root">
      <button
        type="button"
        className={`filter-popup-backdrop ${active ? 'filter-popup-backdrop--open' : ''}`}
        onClick={commit}
        aria-label={tr('داخستن', 'إغلاق', 'Close')}
        data-close-modal
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`filter-popup-card ${size === 'large' ? 'filter-popup-card--large' : ''} ${active ? 'filter-popup-card--open' : ''}`}
        onTransitionEnd={onTransitionEnd}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-royal-800/70">
          <h3 className="filter-popup-title !mb-0 !pb-0 !border-0">{title}</h3>
          <button
            type="button"
            onClick={close}
            aria-label={tr('داخستن', 'إغلاق', 'Close')}
            data-close-modal
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-royal-700/80 bg-royal-900/80 text-royal-300 hover:border-royal-500 hover:text-white transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {children}

        {shouldShowFooter && (
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-royal-800/70 pt-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={close}
                aria-label={tr('دەرچوون', 'إغلاق', 'Close')}
                title={tr('دەرچوون', 'إغلاق', 'Close')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-royal-700 bg-royal-900/80 text-royal-300 hover:border-red-500/40 hover:text-red-300 active:scale-95 transition"
              >
                <X className="h-4 w-4" />
              </button>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  aria-label={tr('سفرکردنەوە', 'إعادة تعيين', 'Reset')}
                  title={tr('سفرکردنەوە', 'إعادة تعيين', 'Reset')}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-royal-700 bg-royal-900/80 px-2.5 text-xs font-semibold text-royal-200 hover:border-gold-500/40 hover:text-gold-300 active:scale-95 transition"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{tr('سفرکردنەوە', 'إعادة تعيين', 'Reset')}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={commit}
              aria-label={t.filters.apply}
              title={t.filters.apply}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gold-500 px-4 text-xs font-bold text-royal-950 shadow-md hover:bg-gold-400 active:scale-95 transition"
            >
              <Check className="h-4 w-4 stroke-[2.5]" />
              <span>{t.filters.apply}</span>
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
