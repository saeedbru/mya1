import fs from 'fs';
import path from 'path';

type Locale = 'en' | 'fa';

interface Translations {
  [key: string]: string | Translations;
}

class I18nService {
  private translations: Map<Locale, Translations> = new Map();
  private defaultLocale: Locale = 'en';

  constructor() {
    this.loadTranslations();
  }

  private loadTranslations(): void {
    const localesDir = path.join(__dirname);
    const supportedLocales: Locale[] = ['en', 'fa'];

    for (const locale of supportedLocales) {
      const filePath = path.join(localesDir, `${locale}.json`);
      try {
        const content = fs.readFileSync(filePath, 'utf8');
        this.translations.set(locale, JSON.parse(content));
      } catch (error) {
        console.warn(`Failed to load translations for ${locale}:`, error);
      }
    }
  }

  getSupportedLocales(): Locale[] {
    return Array.from(this.translations.keys());
  }

  resolveLocale(acceptLanguage?: string, userLocale?: string): Locale {
    if (userLocale) {
      const normalized = String(userLocale).toLowerCase().split('-')[0];
      if (this.translations.has(normalized as Locale)) {
        return normalized as Locale;
      }
    }

    if (acceptLanguage) {
      const languages = acceptLanguage
        .split(',')
        .map(lang => lang.trim().toLowerCase().split('-')[0])
        .filter(lang => this.translations.has(lang as Locale));

      if (languages.length > 0) {
        return languages[0] as Locale;
      }
    }

    return this.defaultLocale;
  }

  private getNestedValue(obj: Translations, key: string): string | undefined {
    const keys = key.split('.');
    let current: any = obj;

    for (const k of keys) {
      if (current && typeof current === 'object' && k in current) {
        current = current[k];
      } else {
        return undefined;
      }
    }

    if (typeof current === 'string') {
      return current;
    }

    return undefined;
  }

  t(key: string, locale: Locale = this.defaultLocale, options?: Record<string, any>): string {
    const translations = this.translations.get(locale);
    if (!translations) {
      return key;
    }

    let message = this.getNestedValue(translations, key);

    if (!message) {
      const fallbackTranslations = this.translations.get(this.defaultLocale);
      if (fallbackTranslations) {
        message = this.getNestedValue(fallbackTranslations, key);
      }
    }

    if (!message) {
      return key;
    }

    if (options) {
      for (const [k, v] of Object.entries(options)) {
        message = String(message).replace(new RegExp(`{{${k}}}`, 'g'), String(v));
      }
    }

    return message;
  }
}

export const i18nService = new I18nService();
export type { Locale, Translations };
