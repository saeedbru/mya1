import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fa from './locales/fa.json';

const DEFAULT_LOCALE = 'fa';

const savedLocale = (() => {
  try {
    return localStorage.getItem('locale') || DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
})();

i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: en,
    },
    fa: {
      translation: fa,
    },
  },
  lng: savedLocale,
  fallbackLng: DEFAULT_LOCALE,
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  try {
    localStorage.setItem('locale', lng);
  } catch {
    // ignore storage errors
  }
  try {
    const ev = new CustomEvent('locale-changed', {
      detail: { locale: lng },
    });
    window.dispatchEvent(ev);
  } catch {
    // ignore event dispatch errors
  }
});

export default i18n;
