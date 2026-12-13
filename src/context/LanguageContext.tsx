import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  getDictionary,
  getPropertyDescription,
  getPropertyTitle,
  isRtl,
  labelEnum as enumLabel,
  type Lang,
  type TranslationDict,
} from '@/i18n';
import { formatNumber, toLocalizedDigits } from '@/lib/format';

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: TranslationDict;
  enumLabel: (value: string) => string;
  propertyTitle: (code: string, fallback: string) => string;
  propertyDescription: (code: string, fallback: string) => string;
  rtl: boolean;
  /** Format a number with language-appropriate digits (ku/ar → ٠١٢…). */
  formatNum: (value: number, options?: Intl.NumberFormatOptions) => string;
  /** Convert any Western digits in a string to localized digits. */
  localizeDigits: (value: number | string) => string;
  /** Quick 3-language inline selector (ku, ar, en). */
  tr: (ku: string, ar: string, en: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredLang(): Lang {
  const stored = localStorage.getItem(LANG_STORAGE_KEY);
  if (stored === 'ku' || stored === 'ar' || stored === 'en') return stored;
  return DEFAULT_LANG;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => readStoredLang());

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem(LANG_STORAGE_KEY, next);
  }, []);

  const t = useMemo(() => getDictionary(lang), [lang]);
  const rtl = isRtl(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }, [lang, rtl]);

  const formatNum = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) => formatNumber(value, lang, options),
    [lang],
  );

  const localizeDigits = useCallback(
    (value: number | string) => toLocalizedDigits(value, lang),
    [lang],
  );

  const tr = useCallback(
    (ku: string, ar: string, en: string) => (lang === 'en' ? en : lang === 'ar' ? ar : ku),
    [lang],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t,
      enumLabel: (v: string) => enumLabel(lang, v),
      propertyTitle: (code: string, fallback: string) => getPropertyTitle(code, lang, fallback),
      propertyDescription: (code: string, fallback: string) =>
        getPropertyDescription(code, lang, fallback),
      rtl,
      formatNum,
      localizeDigits,
      tr,
    }),
    [lang, setLang, t, rtl, formatNum, localizeDigits, tr],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
