import nodemailer from 'nodemailer';
import { getDatabase } from '../database/connection';
import { buildBrandedEmailHtml, buildBrandedEmailText, detectEmailLocale, getEmailAppUrl, type EmailLocale } from './email-template.service';
import { i18nService } from '../i18n/i18n.service';
import { renderInboxTemplateFields } from './inbox-template.service';

interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from?: string;
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
let smtpConfig: SmtpConfig | null = null;
let emailLogsTablePromise: Promise<void> | null = null;

async function loadSmtpConfig(): Promise<typeof smtpConfig> {
  try {
    const result = await getDatabase().query("SELECT value FROM system_settings WHERE key = 'smtp_config' LIMIT 1");
    if (result.rows.length > 0 && result.rows[0].value) {
      return result.rows[0].value;
    }
  } catch (error) {
    console.warn('[email] Failed to load SMTP config from DB:', error);
  }
  return null;
}

async function getTransporter(): Promise<ReturnType<typeof nodemailer.createTransport> | null> {
  if (!transporter) {
    const dbConfig = await loadSmtpConfig();
    if (dbConfig) {
      smtpConfig = dbConfig as typeof smtpConfig;
    }
    const host = dbConfig?.host || process.env.SMTP_HOST;
    const port = parseInt(String(dbConfig?.port || process.env.SMTP_PORT || '587'), 10);
    const user = dbConfig?.user || process.env.SMTP_USER;
    const pass = dbConfig?.pass || process.env.SMTP_PASS;
    const from = dbConfig?.from || process.env.MAIL_FROM || process.env.SMTP_USER;

    if (host && user && pass) {
      smtpConfig = { host, port, user, pass, from };
      transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      });
    } else {
      console.warn('[email] SMTP credentials not configured. Emails will be logged only.');
      transporter = null;
    }
  }
  return transporter;
}

async function ensureEmailLogsTable(): Promise<void> {
  if (!emailLogsTablePromise) {
    emailLogsTablePromise = (async () => {
      await getDatabase().query(
        `CREATE TABLE IF NOT EXISTS email_logs (
          id BIGSERIAL PRIMARY KEY,
          recipient VARCHAR(320) NOT NULL,
          subject TEXT,
          message TEXT NOT NULL DEFAULT '',
          status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'simulated')),
          error TEXT,
          locale VARCHAR(10),
          template_key VARCHAR(100),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`
      );
      await getDatabase().query('CREATE INDEX IF NOT EXISTS idx_email_logs_created_at ON email_logs (created_at DESC)');
    })().catch((error) => {
      emailLogsTablePromise = null;
      throw error;
    });
  }
  return emailLogsTablePromise;
}

async function recordEmail(
  to: string,
  subject: string | undefined,
  message: string,
  status: 'success' | 'failed' | 'simulated',
  error?: unknown,
  locale?: string,
  templateKey?: string
): Promise<void> {
  try {
    await ensureEmailLogsTable();
    await getDatabase().query(
      'INSERT INTO email_logs (recipient, subject, message, status, error, locale, template_key) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [
        String(to || '').slice(0, 320),
        subject ? String(subject).slice(0, 1000) : null,
        String(message || '').slice(0, 10000),
        status,
        error ? String(error instanceof Error ? error.message : error).slice(0, 1000) : null,
        locale || null,
        templateKey || null
      ]
    );
  } catch (logError) {
    console.error('[email] Failed to save email log:', logError);
  }
}

export async function initMailer(): Promise<void> {
  try {
    await getTransporter();
    if (!transporter) {
      console.warn('[email] SMTP not configured; emails will be logged only');
    }
  } catch (e) {
    console.error('[email] init failed', e);
  }
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html?: string;
  text?: string;
  locale?: EmailLocale;
  templateKey?: string;
}

export interface SendEmailResult {
  queued: boolean;
  dev?: boolean;
  error?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult>;
export async function sendEmail(to: string, subject: string, html: string, locale?: EmailLocale, templateKey?: string): Promise<SendEmailResult>;
export async function sendEmail(arg1: SendEmailOptions | string, subject?: string, html?: string, locale?: EmailLocale, templateKey?: string): Promise<SendEmailResult> {
  let to: string;
  let subjectStr: string;
  let htmlStr: string | undefined;
  let textStr: string | undefined;
  let localeOpt: EmailLocale | undefined;
  let templateKeyOpt: string | undefined;

  if (typeof arg1 === 'string') {
    to = arg1;
    subjectStr = subject!;
    htmlStr = html;
    localeOpt = locale;
    templateKeyOpt = templateKey;
  } else {
    to = arg1.to;
    subjectStr = arg1.subject;
    htmlStr = arg1.html;
    textStr = arg1.text;
    localeOpt = arg1.locale;
    templateKeyOpt = arg1.templateKey;
  }

  if (!to) return { queued: false };

  const resolvedLocale = localeOpt || detectEmailLocale(htmlStr, subjectStr, textStr);

  // Load dynamic site logo from system_settings (uploaded via Admin -> Settings -> Site Logo)
  let logoUrl: string | undefined;
  try {
    const logoResult = await getDatabase().query("SELECT value FROM system_settings WHERE key = 'logo' LIMIT 1");
    if (logoResult.rows.length > 0) {
      const raw = logoResult.rows[0].value;
      logoUrl = typeof raw === 'string' ? raw : String(raw);
      if (logoUrl && logoUrl.startsWith('/')) {
        logoUrl = `${getEmailAppUrl()}${logoUrl}`;
      }
    }
  } catch {
    // ignore; fallback to default logo
  }

  const linkedHtml = htmlStr ? buildBrandedEmailHtml(htmlStr, resolvedLocale, logoUrl) : undefined;
  const linkedText = textStr ? buildBrandedEmailText(textStr, resolvedLocale) : undefined;

  const mailTransporter = await getTransporter();
  if (!mailTransporter) {
    console.log(`[email/dev] to=${to} subject=${subjectStr}\n${linkedHtml || linkedText}`);
    await recordEmail(to, subjectStr, htmlStr || textStr || '', 'simulated', undefined, resolvedLocale, templateKeyOpt);
    return { queued: true, dev: true };
  }

  try {
    const from = smtpConfig?.from || process.env.MAIL_FROM || process.env.SMTP_USER;
    await mailTransporter.sendMail({
      from,
      to,
      subject: subjectStr,
      text: linkedText || linkedHtml,
      html: linkedHtml,
    });
    await recordEmail(to, subjectStr, htmlStr || textStr || '', 'success', undefined, resolvedLocale, templateKeyOpt);
    return { queued: true };
  } catch (e: any) {
    console.error('[email] send failed, falling back to console log:', e?.message || e);
    console.log(`[email/fallback] to=${to} subject=${subjectStr}\n${linkedHtml || linkedText}`);
    await recordEmail(to, subjectStr, htmlStr || textStr || '', 'failed', e, resolvedLocale, templateKeyOpt);
    return { queued: false, dev: true, error: String(e?.message || e) };
  }
}

export interface InboxNotificationItem {
  title?: string;
  content_name?: string;
  message?: string;
  message_fa?: string;
  template_key?: string;
  template_params?: Record<string, unknown> | string | null;
  locale?: string;
  [key: string]: unknown;
}

export async function sendInboxNotification(
  email: string,
  inboxItem: InboxNotificationItem,
  locale?: EmailLocale
): Promise<void> {
  const resolvedLocale = locale || (inboxItem.locale === 'fa' || inboxItem.locale === 'en'
    ? inboxItem.locale
    : detectEmailLocale(inboxItem.message, inboxItem.message_fa, inboxItem.content_name));
  const localizedItem = renderInboxTemplateFields(inboxItem, resolvedLocale);
  const message = resolvedLocale === 'fa'
    ? localizedItem.message_fa || localizedItem.message || ''
    : localizedItem.message || localizedItem.message_fa || '';
  const subject = localizedItem.title || localizedItem.content_name || i18nService.t('notification.inbox_subject', resolvedLocale);
  const templateKey = localizedItem.template_key;

  const mailTransporter = await getTransporter();
  if (!mailTransporter) {
    console.log(`[email] Would send inbox notification to ${email}: ${subject}`);
    await recordEmail(email, subject, message, 'simulated', undefined, resolvedLocale, templateKey);
    return;
  }

  try {
    const from = smtpConfig?.from || process.env.MAIL_FROM || process.env.SMTP_USER;
    await mailTransporter.sendMail({
      from,
      to: email,
      subject,
      text: buildBrandedEmailText(message, resolvedLocale),
    });
    await recordEmail(email, subject, message, 'success', undefined, resolvedLocale, templateKey);
    console.log(`[email] Sent inbox notification to ${email}`);
  } catch (error) {
    await recordEmail(email, subject, message, 'failed', error, resolvedLocale, templateKey);
    console.error('[email] Failed to send inbox notification:', error);
    throw error;
  }
}

export async function reloadSmtpConfig(): Promise<void> {
  transporter = null;
  smtpConfig = null;
  await getTransporter();
}

export async function getSmtpConfig(): Promise<SmtpConfig | null> {
  if (smtpConfig) {
    return { ...smtpConfig };
  }
  const dbConfig = await loadSmtpConfig();
  if (dbConfig) {
    smtpConfig = dbConfig as SmtpConfig;
    return { ...smtpConfig };
  }
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  smtpConfig = host && user && pass ? { host, port, user, pass, from } : null;
  return smtpConfig ? { ...smtpConfig } : null;
}