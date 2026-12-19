/**
 * Date utilities
 * Based on the old system's date.js
 */

import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';

let persianDateFormatter: Intl.DateTimeFormat | null = null;

function getPersianFormatter(): Intl.DateTimeFormat | null {
  if (persianDateFormatter) return persianDateFormatter;
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    });
    if (formatter.resolvedOptions().calendar !== 'persian') return null;
    persianDateFormatter = formatter;
    return persianDateFormatter;
  } catch {
    return null;
  }
}

function g2j(gYear: number, gMonth: number, gDay: number): { jy: number; jm: number; jd: number } {
  const formatter = getPersianFormatter();
  if (formatter) {
    try {
      const parts = formatter.formatToParts(new Date(Date.UTC(gYear, gMonth - 1, gDay)));
      const jy = Number(parts.find((p) => p.type === 'year')?.value);
      const jm = Number(parts.find((p) => p.type === 'month')?.value);
      const jd = Number(parts.find((p) => p.type === 'day')?.value);
      if (jy && jm && jd) return { jy, jm, jd };
    } catch {
      // fall through to arithmetic conversion
    }
  }

  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gMonth > 2 ? gYear + 1 : gYear;
  const days =
    355666 +
    365 * gYear +
    Math.floor(gy2 / 4) -
    Math.floor(gy2 / 100) +
    Math.floor(gy2 / 400) +
    gDay +
    g_d_m[gMonth - 1];

  let jy = -1595 + 33 * Math.floor(days / 12053);
  let jd = days % 12053;
  jy += 4 * Math.floor(jd / 1461);
  jd %= 1461;
  jy += Math.floor((jd - 1) / 365);

  if (jd > 365) {
    jd = (jd - 1) % 365;
  }

  const jm = jd < 186 ? 1 + Math.floor(jd / 31) : 7 + Math.floor((jd - 186) / 30);
  jd = 1 + (jd < 186 ? jd % 31 : (jd - 186) % 30);

  return { jy, jm, jd };
}

export function toYmd(dateString: string | Date): string {
  if (!dateString) return '';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return String(dateString);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

import { getCurrentLanguage } from '../constants/projectDomainTranslations';
import i18n from '../i18n';

export const MONTH_NAMES_FA = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
];

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function getJalaliParts(date: Date): { jy: number; jm: number; jd: number } {
  return g2j(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function isJalaliLeapYear(jy: number): boolean {
  const r = ((jy % 33) + 33) % 33;
  return [1, 5, 9, 13, 17, 22, 26, 30].includes(r);
}

export function jalaliMonthDays(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

function isFaLocale(): boolean {
  return String(getCurrentLanguage() || '').toLowerCase().startsWith('fa');
}

export function toDisplayDate(dateString: string | Date, dateFormat?: string): string {
  if (!dateString) return '';
  
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';

  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (isFa) {
    const jalali = g2j(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const mStr = String(jalali.jm).padStart(2, '0');
    const dStr = String(jalali.jd).padStart(2, '0');
    return toPersianDigits(`${jalali.jy}/${mStr}/${dStr}`);
  }

  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();

  const yStr = String(y);
  const mStr = String(m).padStart(2, '0');
  const dStr = String(d).padStart(2, '0');

  if (dateFormat) {
    switch (dateFormat) {
      case 'MM/dd/yyyy': return `${mStr}/${dStr}/${yStr}`;
      case 'dd/MM/yyyy': return `${dStr}/${mStr}/${yStr}`;
      case 'yyyy-MM-dd': return `${yStr}-${mStr}-${dStr}`;
      default: break;
    }
  }

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function timeAgoDisplay(dateString: string | Date): string {
  if (!dateString) return '';
  
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);

  const locale = getCurrentLanguage();
  const _isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (diffSeconds < 60) return i18n.t('time_ago_now');
  if (diffMinutes < 60) return i18n.t(diffMinutes === 1 ? 'time_ago_minute' : 'time_ago_minutes', { count: diffMinutes });
  if (diffHours < 24) return i18n.t(diffHours === 1 ? 'time_ago_hour' : 'time_ago_hours', { count: diffHours });
  if (diffDays < 7) return i18n.t(diffDays === 1 ? 'time_ago_day' : 'time_ago_days', { count: diffDays });
  if (diffWeeks < 4) return i18n.t(diffWeeks === 1 ? 'time_ago_week' : 'time_ago_weeks', { count: diffWeeks });
  if (diffMonths < 12) return i18n.t(diffMonths === 1 ? 'time_ago_month' : 'time_ago_months', { count: diffMonths });
  return i18n.t(diffYears === 1 ? 'time_ago_year' : 'time_ago_years', { count: diffYears });
}

export function formatDate(dateString: string | Date, format: 'short' | 'long' | 'time' = 'short', dateFormat?: string): string {
  if (!dateString) return '';
  
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';

  if (dateFormat) {
    return toDisplayDate(dateString, dateFormat);
  }

  if (format === 'time') {
    return '';
  }

  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  let y = date.getFullYear();
  let m = date.getMonth() + 1;
  let d = date.getDate();

  if (isFa) {
    const jalali = g2j(y, m, d);
    y = jalali.jy;
    m = jalali.jm;
    d = jalali.jd;
  }

  const mStr = String(m).padStart(2, '0');
  const dStr = String(d).padStart(2, '0');

  if (format === 'short') {
    return isFa ? toPersianDigits(`${y}/${mStr}/${dStr}`) : date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  if (isFa) {
    return toPersianDigits(`${y}/${mStr}/${dStr}`);
  }

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateTime(dateString: string | Date, dateFormat?: string): string {
  if (!dateString) return '';

  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';

  if (isFaLocale()) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return toPersianDigits(`${toDisplayDate(date, dateFormat)} ${hh}:${mm}:${ss}`);
  }

  if (dateFormat) {
    const time = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return `${toDisplayDate(date, dateFormat)} ${time}`;
  }

  return date.toLocaleString('en-US');
}

export function formatTime(dateString: string | Date): string {
  if (!dateString) return '';

  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';

  return date.toLocaleTimeString(isFaLocale() ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' });
}

export function formatDisplayYear(date: Date = new Date()): string {
  if (isFaLocale()) {
    return toPersianDigits(getJalaliParts(date).jy);
  }
  return String(date.getFullYear());
}

export function isToday(dateString: string | Date): boolean {
  if (!dateString) return false;
  
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  const today = new Date();
  
  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (isFa) {
    const jToday = g2j(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const jDate = g2j(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return jToday.jy === jDate.jy && jToday.jm === jDate.jm && jToday.jd === jDate.jd;
  }
  
  return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate();
}

export function isYesterday(dateString: string | Date): boolean {
  if (!dateString) return false;
  
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  
  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (isFa) {
    const jYesterday = g2j(yesterday.getFullYear(), yesterday.getMonth() + 1, yesterday.getDate());
    const jDate = g2j(date.getFullYear(), date.getMonth() + 1, date.getDate());
    return jYesterday.jy === jDate.jy && jYesterday.jm === jDate.jm && jYesterday.jd === jDate.jd;
  }
  
  return date.getFullYear() === yesterday.getFullYear() && date.getMonth() === yesterday.getMonth() && date.getDate() === yesterday.getDate();
}

export function formatRelativeDate(dateString: string | Date): string {
  if (!dateString) return '';
  
  const locale = getCurrentLanguage();
  const _isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (isToday(dateString)) return i18n.t('date_today');
  if (isYesterday(dateString)) return i18n.t('date_yesterday');
  
  return toDisplayDate(dateString);
}

export function safeFormatDistanceToNow(dateString: string | Date | null | undefined, _options?: Intl.RelativeTimeFormatOptions): string {
  if (!dateString) return '';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';
  try {
    const locale = getCurrentLanguage();
    const rtf = new Intl.RelativeTimeFormat(locale === 'fa' ? 'fa-IR' : 'en', { numeric: 'auto' });
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMinutes = Math.round(diffMs / 60000);
    if (Math.abs(diffMinutes) < 60) {
      return rtf.format(diffMinutes, 'minute');
    }
    const diffHours = Math.round(diffMs / 3600000);
    if (Math.abs(diffHours) < 24) {
      return rtf.format(diffHours, 'hour');
    }
    const diffDays = Math.round(diffMs / 86400000);
    return rtf.format(diffDays, 'day');
  } catch {
    return '';
  }
}

export function formatRelativeToNow(dateString: string | Date, options: { addSuffix?: boolean } = {}): string {
  if (!dateString) return '';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return '';
  const isFa = String(getCurrentLanguage() || '').toLowerCase().startsWith('fa');
  let result = formatDistanceToNow(date, {
    addSuffix: options.addSuffix ?? true,
    locale: isFa ? faIR : undefined,
  });
  if (isFa) result = toPersianDigits(result);
  return result;
}

export default {
  toYmd,
  toDisplayDate,
  timeAgoDisplay,
  formatDate,
  formatDateTime,
  formatTime,
  formatDisplayYear,
  formatRelativeToNow,
  toPersianDigits,
  getJalaliParts,
  jalaliMonthDays,
  isJalaliLeapYear,
  MONTH_NAMES_FA,
  isToday,
  isYesterday,
  formatRelativeDate,
  safeFormatDistanceToNow,
};
