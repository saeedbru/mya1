export const resolveAdLink = (ad?: { link_url?: string; link?: string } | null, apiBase?: string): string | undefined => {
  const raw = (ad?.link_url || ad?.link || '').trim();
  if (!raw) return undefined;
  // Accept absolute URLs with http/https
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {
    // Not a standard URL - could be a relative path; fall through
  }
  // Treat as relative path (prepend apiBase if provided and link doesn't start with / or have a protocol)
  if (raw && apiBase && !raw.startsWith('http://') && !raw.startsWith('https://') && !raw.startsWith('/') && !raw.includes('://')) {
    return `${apiBase}/ads/link/${raw}`;
  }
  // Return raw if it starts with / (root-relative path)
  if (raw.startsWith('/')) return raw;
  return undefined;
};
