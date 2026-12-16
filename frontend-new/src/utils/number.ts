import i18n from '../i18n';

export type FormatNumberOptions = {
  /** نمایش علامت مثبت (مثل +۵) — علامت در سمت چپ عدد قرار می‌گیرد */
  showSign?: boolean;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
};

/**
 * فرمت عدد بر اساس زبان فعلی: ارقام فارسی (۰-۹) در زبان فارسی و لاتین در انگلیسی.
 * در صورت showSign، عدد مثبت با علامت + در سمت چپ برگردانده می‌شود.
 */
export function formatNumber(
  value: number | string | null | undefined,
  options: FormatNumberOptions = {},
): string {
  if (value == null || value === '') return '';

  let num: number;
  if (typeof value === 'string') {
    const cleaned = value
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[^\d.-]/g, '');
    num = Number(cleaned);
  } else {
    num = value;
  }
  if (!Number.isFinite(num)) return String(value);

  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');
  const locale = isFa ? 'fa-IR' : 'en-US';

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
    useGrouping: true,
  }).format(Math.abs(num));

  let sign = '';
  if (num < 0) sign = '-';
  else if (options.showSign && num > 0) sign = '+';

  return sign ? `${sign}${formatted}` : formatted;
}
