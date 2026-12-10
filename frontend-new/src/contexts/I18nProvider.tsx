import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const I18nContext = createContext<{
  locale: string;
  t: (key?: string) => any;
  setLocale: (locale: string) => void;
}>({
  locale: 'fa',
  t: (key?: string) => key,
  setLocale: () => {},
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const { i18n } = useTranslation();
  const [locale, setLocaleState] = useState(i18n.language || 'fa');

  useEffect(() => {
    const applyDir = () => {
      try {
        const loc = String(i18n.language || locale || 'fa').toLowerCase();
        const isRtl = loc === 'fa';
        const html = document.documentElement;
        if (html) {
          html.setAttribute('lang', isRtl ? 'fa' : 'en');
          html.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
        }
        const body = document.body;
        if (body) {
          if (isRtl) body.classList.add('rtl');
          else body.classList.remove('rtl');
        }
      } catch {
        // ignore
      }
    };

    applyDir();

    const onChange = (lng: string) => {
      setLocaleState(lng);
      applyDir();
    };
    i18n.on('languageChanged', onChange);
    return () => {
      i18n.off('languageChanged', onChange);
    };
  }, [i18n, locale]);

  const setLocale = (loc: string) => {
    i18n.changeLanguage(loc);
  };

  const value = useMemo(
    () => ({
      locale,
      t: (key?: string) => key ? i18n.t(key) : '',
      setLocale,
    }),
    [locale, i18n]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export default I18nContext;

