import { i18nService, Locale } from '../i18n/i18n.service';

interface InboxTemplateFields {
  template_key?: string;
  template_params?: Record<string, unknown> | string | null;
  message?: string;
  message_fa?: string;
  title?: string;
  content_name?: string;
}

export function translateRoleLabel(role: string, locale: Locale): string {
  const aliases: Record<string, string> = {
    owner: 'owner',
    'project owner': 'owner',
    'مالک': 'owner',
    'مالک پروژه': 'owner',
    manager: 'manager',
    'project manager': 'manager',
    'مدیر پروژه': 'manager',
    editor: 'editor',
    'ویرایشگر': 'editor',
    viewer: 'viewer',
    'بیننده': 'viewer',
    coordinator: 'coordinator',
    'هماهنگ‌کننده': 'coordinator',
    contributor: 'contributor',
    'مشارکت‌کننده': 'contributor',
    provider: 'provider',
    'ارائه‌دهنده': 'provider',
  };
  const normalizedRole = role.trim().toLowerCase();
  const roleCode = aliases[normalizedRole] || normalizedRole;
  const domainRoleKey = `projectRoles.${roleCode}`;
  const domainRoleLabel = i18nService.t(domainRoleKey, locale);
  if (domainRoleLabel !== domainRoleKey) return domainRoleLabel;

  const fallbackKey = `error.${roleCode}`;
  const fallbackLabel = i18nService.t(fallbackKey, locale);
  return fallbackLabel === fallbackKey ? role : fallbackLabel;
}

const translateControlledParam = (key: string, value: unknown, locale: Locale): unknown => {
  if (typeof value !== 'string') return value;

  if (key === 'role') return translateRoleLabel(value, locale);

  const translationKey = key === 'triggerType' ? `smartPost.${value}` : value;
  const translatedValue = i18nService.t(translationKey, locale);
  return translatedValue === translationKey ? value : translatedValue;
};

export function renderInboxTemplateFields<T extends InboxTemplateFields>(item: T, locale: Locale): T {
  if (!item.template_key) return item;

  let params: Record<string, unknown> = {};
  if (typeof item.template_params === 'string') {
    try {
      params = JSON.parse(item.template_params) as Record<string, unknown>;
    } catch (error) {
      console.error('[InboxTemplate] Failed to parse template params:', error);
      return item;
    }
  } else if (item.template_params && typeof item.template_params === 'object' && !Array.isArray(item.template_params)) {
    params = item.template_params;
  }

  const localizedParams = { ...params };
  const faParams = { ...params };
  for (const key of ['role', 'entityType', 'triggerType', 'status']) {
    if (key in localizedParams) {
      localizedParams[key] = translateControlledParam(key, localizedParams[key], locale);
      faParams[key] = translateControlledParam(key, faParams[key], 'fa');
    }
  }

  const renderedMessage = i18nService.t(item.template_key, locale, localizedParams);
  const renderedFa = i18nService.t(item.template_key, 'fa', faParams);
  if (renderedMessage === item.template_key || renderedMessage.includes('{{')) return item;

  const titleKey = item.template_key.replace(/_message$/, '_title');
  const renderedTitle = titleKey !== item.template_key ? i18nService.t(titleKey, locale) : undefined;
  return {
    ...item,
    message: renderedMessage,
    message_fa: renderedFa === item.template_key || renderedFa.includes('{{') ? item.message_fa : renderedFa,
    ...(renderedTitle && renderedTitle !== titleKey && (item.title || item.content_name) ? { title: renderedTitle } : {}),
  };
}
