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

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatJalaliDate(date: Date | string, withDigits = true): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';

  const { jy, jm, jd } = g2j(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  const formatted = `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
  return withDigits ? toPersianDigits(formatted) : formatted;
}

export function formatJalaliDateTime(date: Date | string, withDigits = true): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';

  const datePart = formatJalaliDate(d, withDigits);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  const timePart = withDigits ? toPersianDigits(`${hh}:${mm}:${ss}`) : `${hh}:${mm}:${ss}`;
  return `${datePart} ${timePart}`;
}

export function formatGregorianDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

export function formatDateForLocale(date: Date | string, locale: 'fa' | 'en'): string {
  if (locale === 'fa') {
    return formatJalaliDate(date, true);
  }
  return formatGregorianDate(date);
}

export function formatDateTimeForLocale(date: Date | string, locale: 'fa' | 'en'): string {
  if (locale === 'fa') {
    return formatJalaliDateTime(date, true);
  }
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toISOString().replace('T', ' ').slice(0, 19);
}