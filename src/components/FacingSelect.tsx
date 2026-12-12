import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Compass } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export const FACING_DIRECTIONS = [
  'EAST',
  'WEST',
  'NORTH',
  'SOUTH',
  'NORTH_EAST',
  'NORTH_WEST',
  'SOUTH_EAST',
  'SOUTH_WEST',
] as const;

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
};

export function FacingSelect({ value, onChange, placeholder, className = '' }: Props) {
  const { t, enumLabel } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const defaultPlaceholder = placeholder || t.submit.facingPlaceholder;
  const triggerLabel = value ? enumLabel(value) : defaultPlaceholder;

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const select = (dir: string) => {
    onChange(dir);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`neighborhood-select ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`neighborhood-select-trigger ${open ? 'neighborhood-select-trigger-open' : ''} ${className.includes('input-luxury') ? 'h-11 w-full text-start px-3 bg-royal-800/50 border border-royal-700/50 rounded-xl' : ''}`}
      >
        <span className="neighborhood-select-trigger-label flex items-center gap-2 truncate">
          <Compass className={`h-4 w-4 shrink-0 ${value ? 'text-gold-400' : 'text-royal-400'}`} />
          <span className={value ? '' : 'text-royal-400'}>{triggerLabel}</span>
        </span>
        <ChevronDown className={`neighborhood-select-chevron ${open ? 'neighborhood-select-chevron-open' : ''}`} />
      </button>

      {open && (
        <div className="neighborhood-select-panel z-50">
          <div className="neighborhood-select-box" role="listbox">
            <button
              type="button"
              role="option"
              aria-selected={!value}
              className={`neighborhood-select-option ${!value ? 'neighborhood-select-option-active' : ''}`}
              onClick={() => select('')}
            >
              {defaultPlaceholder}
            </button>
            {FACING_DIRECTIONS.map((dir) => (
              <button
                key={dir}
                type="button"
                role="option"
                aria-selected={value === dir}
                className={`neighborhood-select-option ${value === dir ? 'neighborhood-select-option-active' : ''}`}
                onClick={() => select(dir)}
              >
                {enumLabel(dir)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
