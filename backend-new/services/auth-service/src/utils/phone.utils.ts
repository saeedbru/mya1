const DEFAULT_COUNTRY_CODE = process.env.DEFAULT_COUNTRY_CODE || '+98';

export function isPhoneLike(value: string | undefined | null): boolean {
  if (!value) return false;
  const trimmed = String(value).trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/[^\d]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function normalizePhone(value: string | undefined | null): string | null {
  if (!value) return null;

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  const hasPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/[^\d]/g, '');

  if (!digitsOnly) return null;

  if (hasPlus) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.length < 7) {
    return null;
  }

  return `${DEFAULT_COUNTRY_CODE}${digitsOnly}`;
}
