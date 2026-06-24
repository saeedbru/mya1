// Minimal i18n utility with JSON-based dictionaries and persisted locale
import en from "./locales/en.json";
import fa from "./locales/fa.json";
// Import react-i18next setup
import "./i18next.js";

const DEFAULT_LOCALE = "en";
let currentLocale = (() => {
  try {
    return localStorage.getItem("locale") || DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
})();

const dictionaries = { en, fa };

export function setLocale(locale) {
  currentLocale = dictionaries[locale] ? locale : DEFAULT_LOCALE;
  try {
    localStorage.setItem("locale", currentLocale);
  } catch {}
  try {
    const ev = new CustomEvent("locale-changed", {
      detail: { locale: currentLocale },
    });
    window.dispatchEvent(ev);
  } catch {}
}

export function getLocale() {
  return currentLocale;
}

export function getCurrentLanguage() {
  return currentLocale;
}

export function t(key, params = {}) {
  const dict = dictionaries[currentLocale] || dictionaries[DEFAULT_LOCALE];
  let text = dict[key] ?? key;

  // Replace {{variable}} placeholders with values from params
  Object.keys(params).forEach((paramKey) => {
    const regex = new RegExp(`\\{\\{${paramKey}\\}\\}`, "g");
    text = text.replace(regex, params[paramKey]);
  });

  return text;
}

// Helper to get localized post content
export function getPostContent(post) {
  if (!post) return "";

  const locale = getLocale();

  // If post has localized content fields
  if (locale === "fa" && post.contentFa) {
    return post.contentFa;
  } else if (locale === "en" && post.contentEn) {
    return post.contentEn;
  }

  // Fallback to default content field
  return post.content || "";
}

// Helper to format dates based on current locale
export function formatDate(date, options = {}) {
  if (!date) return "";

  const locale = getLocale();
  const dateObj = typeof date === "string" ? new Date(date) : date;

  // Default options for localized date formatting
  const defaultOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...options,
  };

  try {
    // For Persian locale, use Shamsi calendar (Persian calendar)
    if (locale === "fa") {
      // Use Persian calendar with fa-IR locale
      return dateObj.toLocaleDateString("fa-IR-u-ca-persian", defaultOptions);
    }
    // For English and other locales, use Gregorian calendar
    return dateObj.toLocaleDateString("en-US", defaultOptions);
  } catch {
    return dateObj.toLocaleDateString();
  }
}

export const i18n = { t, setLocale, getLocale, getPostContent, formatDate };

// Safe global fallback for legacy usages without import
// Prevents runtime ReferenceError: t is not defined
try {
  if (typeof window !== "undefined") {
    window.t = window.t || t;
  }
} catch {}
