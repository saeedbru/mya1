import crypto from 'crypto';

const DIGITS = '0123456789';

export function generateNumericCode(len = 6): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += DIGITS[Math.floor(Math.random() * DIGITS.length)];
  }
  return out;
}

export function hashCode(code: string, salt = ''): string {
  return crypto.createHash('sha256').update(`${code}:${salt}`).digest('hex');
}

export function ttlFromNow(minutes = 10): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export function isExpired(iso?: string): boolean {
  if (!iso) return true;
  return new Date(iso).getTime() < Date.now();
}
