const CHAR_MAP: Record<string, string> = {
  ['\u064a']: '\u06cc',
  ['\u0643']: '\u06a9',
  ['\u0649']: '\u06cc',
  ['\u0629']: '\u0647',
  ['\u0624']: '\u0648',
  ['\u0640']: '',
  ['\u00a0']: ' ',
  ['\u200c']: ' ',
  ['\u200d']: ''
};

const DIGIT_MAP: Record<string, string> = {
  ['\u0660']: '0', ['\u0661']: '1', ['\u0662']: '2', ['\u0663']: '3', ['\u0664']: '4',
  ['\u0665']: '5', ['\u0666']: '6', ['\u0667']: '7', ['\u0668']: '8', ['\u0669']: '9',
  ['\u06f0']: '0', ['\u06f1']: '1', ['\u06f2']: '2', ['\u06f3']: '3', ['\u06f4']: '4',
  ['\u06f5']: '5', ['\u06f6']: '6', ['\u06f7']: '7', ['\u06f8']: '8', ['\u06f9']: '9'
};

export function normalizeText(value: string | null | undefined): string {
  if (!value) return '';
  let out = '';
  for (const ch of value) {
    if (CHAR_MAP[ch] !== undefined) {
      out += CHAR_MAP[ch];
    } else if (DIGIT_MAP[ch] !== undefined) {
      out += DIGIT_MAP[ch];
    } else {
      const code = ch.codePointAt(0) || 0;
      if (code >= 0x064b && code <= 0x0652) {
        continue;
      }
      out += ch;
    }
  }
  return out.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function escapeLike(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function sqlNormalizeExpr(column: string): string {
  let expr = `COALESCE(${column}, '')`;
  expr = `replace(${expr}, E'\\u064a', E'\\u06cc')`;
  expr = `replace(${expr}, E'\\u0643', E'\\u06a9')`;
  expr = `replace(${expr}, E'\\u0649', E'\\u06cc')`;
  expr = `replace(${expr}, E'\\u0629', E'\\u0647')`;
  expr = `replace(${expr}, E'\\u0624', E'\\u0648')`;
  expr = `replace(${expr}, E'\\u0640', '')`;
  expr = `replace(${expr}, E'\\u200c', ' ')`;
  expr = `replace(${expr}, E'\\u00a0', ' ')`;
  return `lower(${expr})`;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}
