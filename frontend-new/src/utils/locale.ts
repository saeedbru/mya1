export function detectBrowserLocale(): 'fa' | 'en' {
  try {
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Tehran') return 'fa';
  } catch {
    // ignore timezone detection errors
  }
  const navLang = typeof navigator !== 'undefined' ? String(navigator.language || '') : '';
  return navLang.toLowerCase().startsWith('fa') ? 'fa' : 'en';
}

export function hasExplicitLocale(): boolean {
  try {
    return localStorage.getItem('locale-explicit') === 'true';
  } catch {
    return false;
  }
}
