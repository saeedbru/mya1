import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fa from './locales/fa.json';
import { detectBrowserLocale } from '../utils/locale';

const DEFAULT_LOCALE = 'fa';

const savedLocale = (() => {
  try {
    return localStorage.getItem('locale') || detectBrowserLocale();
  } catch {
    return detectBrowserLocale();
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
    format: (value, format, lng) => {
      if (format === 'number' && typeof value === 'number') {
        const isFa = String(lng || i18n.language || '').toLowerCase().startsWith('fa');
        return new Intl.NumberFormat(isFa ? 'fa-IR' : 'en-US').format(value);
      }
      return value;
    },
  },
});

i18n.on('languageChanged', (lng) => {
  try {
    localStorage.setItem('locale', lng);
    localStorage.setItem('locale-explicit', 'true');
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
