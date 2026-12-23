export type EmailLocale = 'fa' | 'en';

export const SUPPORT_EMAIL = 'brumandfar@gmail.com';

const DEFAULT_LOGO_DATA_URL = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyMDAgNDAiPgogIDxkZWZzPgogICAgPGxpbmVhckdyYWRpZW50IGlkPSJsb2dvR3JhZGllbnQiIHgxPSIwJSIgeTE9IjAlIiB4Mj0iMTAwJSIgeTI9IjAlIj4KICAgICAgPHN0b3Agb2Zmc2V0PSIwJSIgc3RvcC1jb2xvcj0iIzE5NzZkMiIgLz4KICAgICAgPHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjNDJhNWY1IiAvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICA8L2RlZnM+CiAgPHJlY3QgeD0iMCIgeT0iNCIgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iNiIgZmlsbD0idXJsKCNsb2dvR3JhZGllbnQpIiAvPgogIDx0ZXh0IHg9IjE2IiB5PSIyNiIgZm9udC1mYW1pbHk9IkFyaWFsLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjE4IiBmb250LXdlaWdodD0iYm9sZCIgZmlsbD0id2hpdGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkExPC90ZXh0PgogIDx0ZXh0IHg9IjQyIiB5PSIyNyIgZm9udC1mYW1pbHk9IkFyaWFsLCBzYW5zLXNlcmlmIiBmb250LXNpemU9IjE2IiBmb250LXdlaWdodD0iYm9sZCIgZmlsbD0iIzE5NzZkMiI+UGxhdGZvcm08L3RleHQ+Cjwvc3ZnPgo=';

import { formatDateForLocale, formatDateTimeForLocale } from './date-formatter.service';

interface EmailTemplateStrings {
  brand: string;
  slogan: string;
  intro: string;
  featuresTitle: string;
  features: string[];
  linksTitle: string;
  links: Array<{ label: string; path: string }>;
  contactLabel: string;
  loginButton: string;
  footerText: string;
}

const STRINGS: Record<EmailLocale, EmailTemplateStrings> = {
  fa: {
    brand: 'ایوان',
    slogan: 'حذف مرزها، تولید همزمان',
    intro: 'پلتفرم جامع برای مدیریت پروژه، همکاری و کار تیمی هوشمند.',
    featuresTitle: 'قابلیت‌های پلتفرم',
    features: [
      'مدیریت پروژه‌ها، فعالیت‌ها و وظیفه‌ها همراه با تیم، نقش و دسترسی',
      'اشتراک‌گذاری منابع و اسناد، بازارگاه و پیام‌رسانی تیمی',
      'داشبورد، تحلیل و گزارش‌گیری',
    ],
    linksTitle: 'دسترسی سریع',
    links: [
      { label: 'ورود به پلتفرم', path: '/login' },
      { label: 'ثبت‌نام', path: '/register' },
      { label: 'مرکز راهنما', path: '/help' },
      { label: 'مستندات', path: '/documentation' },
      { label: 'بازارگاه', path: '/marketplace' },
    ],
    contactLabel: 'تماس با پشتیبانی',
    loginButton: 'ورود به ایوان',
    footerText: '© ۱۴۰۵ پلتفرم ایوان — کلیه حقوق محفوظ است. این ایمیل برای شما ارسال شد زیرا عضو پلتفرم هستید.',
  },
  en: {
    brand: 'A1',
    slogan: 'Remove barriers, build together',
    intro: 'A comprehensive platform for project management, collaboration, and intelligent teamwork.',
    featuresTitle: 'Platform capabilities',
    features: [
      'Project, activity, and task management with teams, roles, and permissions',
      'Resource and document sharing, marketplace, and team messaging',
      'Dashboard, analytics, and reporting',
    ],
    linksTitle: 'Quick access',
    links: [
      { label: 'Sign in', path: '/login' },
      { label: 'Create account', path: '/register' },
      { label: 'Help Center', path: '/help' },
      { label: 'Documentation', path: '/documentation' },
      { label: 'Marketplace', path: '/marketplace' },
    ],
    contactLabel: 'Support contact',
    loginButton: 'Login to Aivan',
    footerText: '© 2026 A1 Platform — All rights reserved. You received this email because you are a member of the platform.',
  },
};

export function getEmailAppUrl(): string {
  return (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
}

export function emailBrandName(locale: EmailLocale): string {
  return STRINGS[locale].brand;
}

export function detectEmailLocale(...texts: Array<string | undefined>): EmailLocale {
  const hasPersian = texts.some((text) => text && /[\u0600-\u06FF]/.test(text));
  return hasPersian ? 'fa' : 'en';
}

export function formatEmailDate(date: Date | string, locale?: EmailLocale): string {
  const resolved = locale || 'en';
  return formatDateForLocale(date, resolved);
}

export function formatEmailDateTime(date: Date | string, locale?: EmailLocale): string {
  const resolved = locale || 'en';
  return formatDateTimeForLocale(date, resolved);
}

export function buildBrandedEmailHtml(html: string, locale?: EmailLocale, logoUrl?: string): string {
  const resolved = locale || detectEmailLocale(html);
  const strings = STRINGS[resolved];
  const appUrl = getEmailAppUrl();
  const isFa = resolved === 'fa';
  const dir = isFa ? 'rtl' : 'ltr';
  const align = isFa ? 'right' : 'left';
  const fontFamily = isFa ? "Tahoma, Arial, sans-serif" : "Arial, sans-serif";
  const featuresHtml = strings.features.map((feature) => `<li>${feature}</li>`).join('');
  const linksHtml = strings.links
    .map((link) => `<a href="${appUrl}${link.path}" style="color:#1976d2;text-decoration:none;margin:0 6px;">${link.label}</a>`)
    .join('');
  const logoSrc = logoUrl || DEFAULT_LOGO_DATA_URL;

  return `<!DOCTYPE html>
<html dir="${dir}" lang="${resolved}">
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background-color:#f5f7fa;font-family:${fontFamily};">
<div style="max-width:600px;margin:0 auto;border:1px solid #dbe3ec;border-radius:12px;overflow:hidden;background-color:#ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.06);">
  <div style="padding:28px 24px 16px;text-align:center;background:linear-gradient(135deg,#1976d2 0%,#1565c0 100%);color:#ffffff;">
    <img src="${logoSrc}" alt="${strings.brand}" width="160" style="max-width:160px;height:auto;display:block;margin:0 auto 14px;border:0;">
    <div style="font-size:26px;font-weight:bold;letter-spacing:0.5px;margin-bottom:4px;">${strings.brand}</div>
    <div style="font-size:14px;font-weight:400;opacity:0.95;line-height:1.5;">${strings.slogan}</div>
  </div>
  <div style="padding:20px 24px 24px;text-align:${align};direction:${dir};color:#263238;font-size:15px;line-height:1.9;">
    ${html}
    <p style="margin:24px 0 0;text-align:center;"><a href="${appUrl}/login" style="display:inline-block;background-color:#1976d2;color:#ffffff;text-decoration:none;padding:10px 22px;border-radius:4px;">${strings.loginButton}</a></p>
  </div>
  <div style="padding:20px 24px;background-color:#f5f7fa;border-top:1px solid #e3eaf2;text-align:${align};direction:${dir};color:#6b7a90;font-size:12px;line-height:1.7;">
    <div style="width:40px;height:2px;background:#1976d2;margin:${isFa ? '0 right' : '0 left'} auto 12px;border-radius:1px;"></div>
    <p style="margin:0 0 6px;"><strong>${strings.brand}</strong> — ${strings.footerText}</p>
    <p style="margin:0 0 8px;"><strong>${strings.contactLabel}:</strong> <a href="mailto:${SUPPORT_EMAIL}" style="color:#1976d2;text-decoration:none;">${SUPPORT_EMAIL}</a></p>
    <div style="display:flex;justify-content:center;gap:12px;">
      ${linksHtml}
    </div>
  </div>
</div>
</body>
</html>`;
}

export function buildBrandedEmailText(text: string, locale?: EmailLocale): string {
  const resolved = locale || detectEmailLocale(text);
  const strings = STRINGS[resolved];
  const appUrl = getEmailAppUrl();
  const featuresText = strings.features.map((feature) => `- ${feature}`).join('\n');
  const linksText = strings.links.map((link) => `- ${link.label}: ${appUrl}${link.path}`).join('\n');

  const border = '─'.repeat(40);

  return `${border}
${strings.brand}
${strings.slogan}
${border}

${text.trim()}

${border}
${strings.brand} — ${strings.footerText}
${strings.contactLabel}: ${SUPPORT_EMAIL}
${strings.linksTitle}:
${linksText}
${border}`;
}
