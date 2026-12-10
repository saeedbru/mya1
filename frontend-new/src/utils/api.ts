/**
 * Centralized API utility with auto auth refresh
 * Based on the old system's api.js
 */

import axios from 'axios';
import i18n from '@/i18n';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export { API_BASE_URL };

let inFlightRefresh: Promise<string> | null = null;
let refreshCooldownUntil = 0;
let lastRefreshFailure = 0;
const REFRESH_FAILURE_COOLDOWN = 5000;

function toAbsoluteUrl(url: string): string {
  if (typeof url !== 'string') return url;

  // Absolute URLs stay as-is
  if (/^https?:\/\//i.test(url)) return url;

  // Ensure exactly one slash between base and path
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;

  return `${base}${path}`;
}

export function getValidToken(): string | null {
  const token = localStorage.getItem('access_token') || localStorage.getItem('token');
  if (!token) return null;

  try {
    const payload = JSON.parse(atobBase64Url(token.split('.')[1]));
    const now = Date.now() / 1000;
    if (payload.exp && payload.exp < now) {
      return null;
    }
  } catch (e) {
    return null;
  }

  return token;
}

function atobBase64Url(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return atob(base64);
}

function clearAuth(): void {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('user-storage');
  localStorage.removeItem('messaging-storage');
  localStorage.removeItem('auth-storage');
  localStorage.removeItem('inbox-storage');
  localStorage.removeItem('post-storage');
  localStorage.removeItem('home-storage');
  localStorage.removeItem('project-storage');
  localStorage.removeItem('activity-storage');
  localStorage.removeItem('resource-storage');
  localStorage.removeItem('search-storage');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('auth:cleared'));
  }
}

export async function refreshAccessToken(): Promise<string> {
  const now = Date.now();
  if (now < refreshCooldownUntil) {
    throw new Error('Refresh token rate limited - cooldown active');
  }

  if (lastRefreshFailure && now - lastRefreshFailure < REFRESH_FAILURE_COOLDOWN) {
    throw new Error('Refresh token temporarily unavailable');
  }

  if (!inFlightRefresh) {
    const refreshToken = localStorage.getItem('refresh_token');

    if (!refreshToken) {
      throw new Error('No refresh token');
    }

    const refreshController = new AbortController();
    const refreshTimeout = setTimeout(() => refreshController.abort(), 10000);
    inFlightRefresh = fetch(toAbsoluteUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: refreshController.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const error = new Error('refresh_failed') as any;
          error.status = res.status;
          throw error;
        }
        const data = await res.json();

        // Handle both naming conventions
        const newAccessToken = data.accessToken || data.access_token || data.token;
        const newRefreshToken = data.refreshToken || data.refresh_token;

        if (newAccessToken) {
          localStorage.setItem('access_token', newAccessToken);
          localStorage.setItem('token', newAccessToken); // Also set old name for compatibility
          if (newRefreshToken) {
            localStorage.setItem('refresh_token', newRefreshToken);
          }
          return newAccessToken;
        }

        throw new Error('no_token');
      })
      .catch((e) => {
        const status = e?.status || e?.response?.status;
        if (status === 429) {
          refreshCooldownUntil = Date.now() + 30000;
          clearAuth();
          const rateLimitError = new Error('Rate limited during token refresh') as any;
          rateLimitError.status = 429;
          throw rateLimitError;
        }
        if (status === 401 || status === 403) {
          lastRefreshFailure = Date.now();
        }
        throw e;
      })
      .finally(() => {
        clearTimeout(refreshTimeout);
        inFlightRefresh = null;
      });
  }

  return inFlightRefresh;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getValidToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  config.headers['Accept-Language'] = i18n.language || 'fa';

  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
    delete config.headers['content-type'];
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const requestUrl = String(error.config?.url || '');
      const isAuthFormRequest =
        /\/auth\/(login|register|forgot-password|reset-password|refresh|mfa|captcha)/i.test(
          requestUrl
        );

      if (!isAuthFormRequest) {
        const originalRequest = error.config as any;
        if (originalRequest?._authRetry) {
          return Promise.reject(error);
        }

        try {
          const newToken = await refreshAccessToken();
          originalRequest._authRetry = true;
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        } catch (e: any) {
          const status = e?.status || e?.response?.status;
          if (status === 429 || e?.message?.includes('cooldown') || e?.message?.includes('temporarily unavailable')) {
            clearAuth();
          }
          return Promise.reject(error);
        }
      }
    }

    if (error.response?.status === 429) {
      const originalRequest = error.config;
      if (!originalRequest || originalRequest._retryCount >= 3) {
        return Promise.reject(error);
      }

      const requestUrl = String(originalRequest.url || '');
      const isAuthFormRequest =
        /\/auth\/(login|register|forgot-password|reset-password|refresh|mfa|captcha)/i.test(requestUrl);

      if (isAuthFormRequest) {
        return Promise.reject(error);
      }

      const retryAfter =
        error.response.data?.retryAfter ||
        (() => {
          const header = error.response.headers?.['retry-after'];
          if (typeof header === 'string') {
            const parsed = parseInt(header, 10);
            return Number.isFinite(parsed) ? parsed : 1;
          }
          return 1;
        })();

      const delay = Math.min(retryAfter * 1000, 10000);
      originalRequest._retryCount = (originalRequest._retryCount || 0) + 1;

      await new Promise((resolve) => setTimeout(resolve, delay));
      return apiClient(originalRequest);
    }

    return Promise.reject(error);
  }
);

export async function apiFetch(
  input: string | URL | RequestInfo,
  init: RequestInit = {},
  options: { retryOn401?: boolean } = {}
): Promise<Response> {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : (input as Request).url;
  const url = toAbsoluteUrl(rawUrl);

  let token = getValidToken();

  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = init && init.body instanceof FormData;
  if (!isFormData) {
    headers.set('Content-Type', headers.get('Content-Type') || 'application/json');
  }

  const fetchImpl = fetch;

  const doFetch = async (): Promise<Response> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      return await fetchImpl(url, {
        ...init,
        headers,
        signal: init.signal || controller.signal,
      });
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        throw new Error(`Request timed out after 30000ms: ${url}`);
      }
      throw e;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let response = await doFetch();

  if (response.status === 401 && options.retryOn401 !== false) {
    try {
      // If token missing/expired, try refresh
      await refreshAccessToken();
      token = getValidToken();

      const retryHeaders = new Headers(init.headers || {});
      if (token) {
        retryHeaders.set('Authorization', `Bearer ${token}`);
      }

      if (!isFormData) {
        retryHeaders.set('Content-Type', retryHeaders.get('Content-Type') || 'application/json');
      }

      response = await fetchImpl(url, {
        ...init,
        headers: retryHeaders,
      });
    } catch (e: any) {
      const status = e?.status || e?.response?.status;
      if (status === 429 || e?.message?.includes('cooldown') || e?.message?.includes('temporarily unavailable')) {
        clearAuth();
        return response;
      }
      if (e?.message === 'No refresh token') {
        return response;
      }
      return response;
    }
  }

  return response;
}

export function withJson(body: any): { body: string } {
  return { body: JSON.stringify(body) };
}

export function getAPIBaseURL(): string {
  return API_BASE_URL;
}

export function normalizeAvatarUrl(raw: string | undefined | null, id?: string | number): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleanPath = raw.trim();
  if (!cleanPath) return undefined;

  const apiBase = API_BASE_URL;

  if (/^https?:\/\//i.test(cleanPath)) return cleanPath;

  if (cleanPath.startsWith('/uploads/') || cleanPath.startsWith('/media/')) {
    return `${apiBase}${cleanPath}`.replace(/([^:])\/\//g, '$1/');
  }

  if (cleanPath.startsWith('./') || cleanPath.startsWith('../') || !cleanPath.startsWith('/')) {
    return `${apiBase}/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
  }

  if (!cleanPath.includes('/')) {
    const userId = id ? String(id) : undefined;
    if (userId) return `${apiBase}/uploads/users/${userId}/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
    return `${apiBase}/uploads/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
  }

  return `${apiBase}${cleanPath}`.replace(/([^:])\/\//g, '$1/');
}

export { clearAuth };

// Optional: globally patch window.fetch so existing code benefits without refactor
export function installApiFetchInterceptor(): void {
  if (typeof window === 'undefined' || (window as any).__apiFetchInstalled) return;

  // StorefrontRounded original once
  if (!(window as any).__originalFetch) {
    (window as any).__originalFetch = window.fetch.bind(window);
  }

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => apiFetch(input, init || {});
  (window as any).__apiFetchInstalled = true;
}

export default {
  apiFetch,
  withJson,
  getAPIBaseURL,
  clearAuth,
  getValidToken,
  installApiFetchInterceptor,
  apiClient,
};
