export type EmailLocale = 'fa' | 'en';

export const SUPPORT_EMAIL = 'support@a1platform.com';

import { formatDateForLocale, formatDateTimeForLocale } from './date-formatter.service';

interface EmailTemplateStrings {
  brand: string;
  intro: string;
  featuresTitle: string;
  features: string[];
  linksTitle: string;
  links: Array<{ label: string; path: string }>;
  contactLabel: string;
  loginButton: string;
}

const STRINGS: Record<EmailLocale, EmailTemplateStrings> = {
  fa: {
    brand: 'ایوان',
    intro: 'پلتفرم جامع برای مدیریت پروژه، همکاری و کار تیمی هوشمند.',
    featuresTitle: 'قابلیت‌های پلتفرم',
    features: [
      'مدیریت پروژه‌ها، فعالیت‌ها و تسک‌ها همراه با تیم، نقش و دسترسی',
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
    loginButton: 'ورود به پلتفرم',
  },
  en: {
    brand: 'A1',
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
    loginButton: 'Open A1 Platform',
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

export function buildBrandedEmailHtml(html: string, locale?: EmailLocale): string {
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

  return `<!DOCTYPE html>
<html dir="${dir}" lang="${resolved}">
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background-color:#f5f7fa;font-family:${fontFamily};">
<div style="max-width:600px;margin:0 auto;background-color:#ffffff;">
  <div style="padding:28px 24px 8px;text-align:center;">
    <img src="${appUrl}/logo.svg" alt="${strings.brand}" width="180" style="max-width:180px;height:auto;border:0;">
    <div style="font-size:22px;font-weight:bold;color:#1976d2;margin-top:10px;">${strings.brand}</div>
  </div>
  <div style="padding:12px 24px 24px;text-align:${align};direction:${dir};color:#263238;font-size:15px;line-height:1.9;">
    ${html}
    <p style="margin:20px 0 0;"><a href="${appUrl}/login" style="display:inline-block;background-color:#1976d2;color:#ffffff;text-decoration:none;padding:10px 22px;border-radius:4px;">${strings.loginButton}</a></p>
  </div>
  <div style="padding:20px 24px;background-color:#eef3f8;color:#455a64;font-size:13px;line-height:1.9;text-align:${align};direction:${dir};">
    <p style="margin:0 0 8px;"><strong>${strings.brand}</strong> — ${strings.intro}</p>
    <p style="margin:0 0 4px;"><strong>${strings.featuresTitle}:</strong></p>
    <ul style="margin:0 0 12px;padding-${isFa ? 'right' : 'left'}:18px;">${featuresHtml}</ul>
    <p style="margin:0 0 8px;"><strong>${strings.linksTitle}:</strong> ${linksHtml}</p>
    <p style="margin:0;">${strings.contactLabel}: <a href="mailto:${SUPPORT_EMAIL}" style="color:#1976d2;text-decoration:none;">${SUPPORT_EMAIL}</a></p>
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

  return `${text.trim()}

---
${strings.brand} — ${strings.intro}
${strings.featuresTitle}:
${featuresText}
${strings.linksTitle}:
${linksText}
${strings.contactLabel}: ${SUPPORT_EMAIL}`;
}
