import { useEffect, useState } from 'react';
import settingsService from '@/features/settings/services/settings.service';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
export const DEFAULT_SITE_LOGO = '/logo.svg';

let cachedLogoUrl: string | null | undefined;
let inflight: Promise<string | null> | null = null;
const listeners = new Set<(value: string | null) => void>();

function notify(value: string | null) {
  cachedLogoUrl = value;
  listeners.forEach((listener) => listener(value));
}

export function setSiteLogoCache(value: string | null): void {
  notify(value);
}

export function resolveSiteLogoSrc(logoUrl: string | null | undefined): string {
  if (!logoUrl) return DEFAULT_SITE_LOGO;
  if (/^(https?:)?\/\//i.test(logoUrl) || logoUrl.startsWith('data:') || logoUrl.startsWith('blob:')) {
    return logoUrl;
  }
  return `${API_BASE}${logoUrl}`;
}

function faviconType(href: string): string {
  const clean = href.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.svg') || clean.startsWith('data:image/svg')) return 'image/svg+xml';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.ico')) return 'image/x-icon';
  return 'image/png';
}

export function applySiteFavicon(logoUrl: string | null | undefined): void {
  if (typeof document === 'undefined') return;
  const href = resolveSiteLogoSrc(logoUrl);
  const type = faviconType(href);

  const links = Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']"));
  if (links.length === 0) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = type;
    link.href = href;
    document.head.appendChild(link);
    return;
  }

  links.forEach((link) => {
    link.href = href;
    link.type = type;
  });
}

async function loadSiteLogo(): Promise<string | null> {
  if (cachedLogoUrl !== undefined) return cachedLogoUrl;
  if (!inflight) {
    inflight = settingsService
      .getSystemLogo()
      .then((data) => {
        const value = data?.logo ?? null;
        notify(value);
        return value;
      })
      .catch((err) => {
        console.error('Failed to load site logo:', err);
        notify(null);
        return null;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useSiteLogo() {
  const [logoUrl, setLogoUrl] = useState<string | null | undefined>(cachedLogoUrl);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const listener = (value: string | null) => {
      setLogoUrl(value);
      setLogoError(false);
    };
    listeners.add(listener);

    if (cachedLogoUrl === undefined) {
      void loadSiteLogo();
    } else {
      setLogoUrl(cachedLogoUrl);
    }

    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (logoUrl === undefined) return;
    applySiteFavicon(logoError ? null : logoUrl);
  }, [logoUrl, logoError]);

  const resolvedLogoSrc = logoError ? DEFAULT_SITE_LOGO : resolveSiteLogoSrc(logoUrl);

  return { logoUrl: logoUrl ?? null, logoSrc: resolvedLogoSrc, logoError, setLogoError };
}
