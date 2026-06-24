import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getLocale, setLocale as coreSetLocale, t as coreT } from ".";

const I18nContext = createContext({
  locale: "en",
  t: (k) => k,
  setLocale: () => {},
});

export function I18nProvider({ children }) {
  const [locale, setLocaleState] = useState(getLocale());

  useEffect(() => {
    const onChange = (e) => setLocaleState(e?.detail?.locale || getLocale());
    window.addEventListener("locale-changed", onChange);
    return () => window.removeEventListener("locale-changed", onChange);
  }, []);

  const setLocale = (loc) => coreSetLocale(loc);

  const value = useMemo(
    () => ({
      locale,
      t: coreT,
      setLocale,
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export default I18nContext;
