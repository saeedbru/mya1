import { getDatabase } from '@shared/database/connection';

export interface SmsConfig {
  provider?: string;
  api_key?: string;
  api_secret?: string;
  from_number?: string;
  sender_id?: string;
  enabled?: boolean;
  pattern_code?: string;
}

let smsConfig: SmsConfig | null = null;

async function recordSms(to: string, text: string, status: 'success' | 'failed' | 'simulated', error?: unknown): Promise<void> {
  try {
    await getDatabase().query(
      'INSERT INTO sms_logs (recipient, message, status, error) VALUES ($1, $2, $3, $4)',
      [to, text, status, error ? String(error instanceof Error ? error.message : error).slice(0, 1000) : null]
    );
  } catch (logError) {
    console.error('[sms] Failed to save SMS log:', logError);
  }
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
    provider: process.env.SMS_PROVIDER,
    api_key: process.env.SMS_API_KEY,
    api_secret: process.env.SMS_API_SECRET,
    from_number: process.env.SMS_FROM_NUMBER,
    sender_id: process.env.SMS_SENDER_ID,
    enabled: process.env.SMS_ENABLED === 'true',
  };
  smsConfig = envConfig;
  return { ...smsConfig };
}

export async function reloadSmsConfig(): Promise<void> {
  smsConfig = null;
  await getSmsConfig();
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

export async function sendSms(
  to: string,
  text: string,
  options: { appendWebsiteUrl?: boolean } = {}
): Promise<{ queued: boolean; dev?: boolean }> {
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
      await recordSms(recipient, message, 'simulated');
      return { queued: true, dev: true };
    }

    switch (config.provider) {
      case 'twilio':
      case 'aws':
      case 'ippanel': {
        const result = config.provider === 'twilio'
          ? await sendTwilioSms(config, recipient, message)
          : config.provider === 'aws'
            ? await sendAwsSms(config, recipient, message)
            : await sendIppanelSms(config, recipient, message);
        await recordSms(recipient, message, 'success');
        return result;
      }
      default:
        console.log(`[sms/dev] Unknown provider ${config.provider || 'none'}, logging only. to=${recipient}: ${message}`);
        await recordSms(recipient, message, 'simulated');
        return { queued: true, dev: true };
    }
  } catch (error) {
    await recordSms(recipient, message, 'failed', error);
    console.error('[sms] Failed to send SMS:', error);
    throw error;
  }
}

async function sendTwilioSms(config: SmsConfig, to: string, text: string): Promise<{ queued: boolean }> {
  const twilio = require('twilio');
  const client = twilio(config.api_key, config.api_secret, { from: config.from_number || config.sender_id });
  await client.messages.create({ body: text, from: config.from_number || config.sender_id, to });
  console.log(`[sms/twilio] Sent to ${to}`);
  return { queued: true };
}

async function sendAwsSms(config: SmsConfig, to: string, text: string): Promise<{ queued: boolean }> {
  const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
  const client = new SNSClient({ region: config.api_secret || 'us-east-1' });
  await client.send(new PublishCommand({ Message: text, PhoneNumber: to }));
  console.log(`[sms/aws] Sent to ${to}`);
  return { queued: true };
}

async function sendIppanelSms(config: SmsConfig, to: string, text: string): Promise<{ queued: boolean }> {
  const ippanel = require('ippanel-node-sdk');
  const client = ippanel.createClient(config.api_key);
  const sender = config.sender_id || config.from_number;
  if (config.pattern_code) {
    await client.sendPattern(config.pattern_code, sender, to, { code: text });
  } else {
    await client.sendWebservice(text, sender, [to]);
  }
  console.log(`[sms/ippanel] Sent to ${to}`);
  return { queued: true };
}
