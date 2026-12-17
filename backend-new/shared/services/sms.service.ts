import { getDatabase } from '../database/connection';
import { enqueueSmsRetry } from './notification-queue.service';
import ippanel from 'ippanel-node-sdk';

export interface SmsConfig {
  api_key?: string;
  from_number?: string;
  sender_id?: string;
  enabled?: boolean;
  pattern_code?: string;
}

export interface SendSmsOptions {
  appendWebsiteUrl?: boolean;
  templateKey?: string;
  locale?: string;
  fromQueue?: boolean;
}

export interface SendSmsResult {
  queued: boolean;
  dev?: boolean;
}

let smsConfig: SmsConfig | null = null;

async function recordSms(
  to: string,
  text: string,
  status: 'success' | 'failed' | 'simulated',
  error?: unknown,
  templateKey?: string,
  locale = 'fa',
  fromNumber = ''
): Promise<void> {
  try {
    await getDatabase().query(
      'INSERT INTO sms_logs (recipient, message, status, error, template_key, locale, from_number) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [
        to,
        text,
        status,
        error ? String(error instanceof Error ? error.message : error).slice(0, 1000) : null,
        templateKey || null,
        locale,
        fromNumber || null,
      ]
    );
  } catch (logError) {
    console.error('[sms] Failed to save SMS log:', logError);
  }
}

function normalizeRecipientPhone(value: string): string {
  const trimmed = String(value || '').trim();
  const compact = trimmed.replace(/[\s()-]/g, '');
  let normalized = compact;

  if (normalized.startsWith('00')) normalized = `+${normalized.slice(2)}`;
  if (/^09\d{9}$/.test(normalized)) normalized = `+98${normalized.slice(1)}`;
  else if (/^9\d{9}$/.test(normalized)) normalized = `+98${normalized}`;
  else if (/^989\d{9}$/.test(normalized)) normalized = `+${normalized}`;

  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
    throw new Error('شماره گیرنده باید با فرمت بین‌المللی وارد شود؛ برای نمونه +989123456789.');
  }
  return normalized;
}

export async function loadSmsConfig(): Promise<SmsConfig | null> {
  try {
    const result = await getDatabase().query("SELECT value FROM system_settings WHERE key = 'sms_config' LIMIT 1");
    if (result.rows.length > 0 && result.rows[0].value) {
      smsConfig = result.rows[0].value as SmsConfig;
      return smsConfig;
    }
  } catch (error) {
    console.warn('[sms] Failed to load SMS config from DB:', error);
  }
  return null;
}

export async function getSmsConfig(): Promise<SmsConfig> {
  if (smsConfig) {
    return { ...smsConfig };
  }
  const dbConfig = await loadSmsConfig();
  if (dbConfig) {
    return { ...dbConfig };
  }
  const envConfig: SmsConfig = {
    api_key: process.env.SMS_API_KEY,
    from_number: process.env.SMS_FROM_NUMBER,
    sender_id: process.env.SMS_SENDER_ID,
    enabled: process.env.SMS_ENABLED === 'true',
    pattern_code: process.env.SMS_PATTERN_CODE,
  };
  smsConfig = envConfig;
  return { ...smsConfig };
}

export async function reloadSmsConfig(): Promise<void> {
  smsConfig = null;
  await getSmsConfig();
}

async function sendIppanelSms(config: SmsConfig, to: string, text: string): Promise<{ queued: boolean }> {
  const client = ippanel.createClient(config.api_key!);
  const sender = config.sender_id || config.from_number || '';
  if (config.pattern_code) {
    await client.sendPattern(config.pattern_code, sender, to, { code: text });
  } else {
    await client.sendWebservice(text, sender, [to]);
  }
  console.log(`[sms/ippanel] Sent to ${to}`);
  return { queued: true };
}

export async function sendSms(
  to: string,
  text: string,
  options: SendSmsOptions = {}
): Promise<SendSmsResult> {
  const appUrl = process.env.FRONTEND_URL?.trim().replace(/\/$/, '');
  const body = text.trim();
  const message = options.appendWebsiteUrl !== false && appUrl && !/https?:\/\//i.test(body)
    ? `${body}\n${appUrl}`
    : body;
  let recipient = to;

  try {
    recipient = normalizeRecipientPhone(to);
    const config = await getSmsConfig();

    if (!config || !config.enabled || !config.api_key) {
      console.log(`[sms/dev] to=${recipient}: ${message}`);
      await recordSms(recipient, message, 'simulated', undefined, options.templateKey, options.locale, config.sender_id || config.from_number || '');
      return { queued: true, dev: true };
    }

    await sendIppanelSms(config, recipient, message);
    await recordSms(recipient, message, 'success', undefined, options.templateKey, options.locale, config.sender_id || config.from_number || '');
    return { queued: true };
  } catch (error) {
    await recordSms(recipient, message, 'failed', error, options.templateKey, options.locale, '');
    console.error('[sms] Failed to send SMS:', error);
    if (!options.fromQueue) {
      await enqueueSmsRetry({
        to: recipient,
        text: message,
        templateKey: options.templateKey,
        locale: options.locale,
        source: 'shared',
      });
    }
    return { queued: false };
  }
}