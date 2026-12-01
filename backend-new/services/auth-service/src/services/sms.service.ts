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

export async function sendSms(to: string, text: string): Promise<{ queued: boolean; dev?: boolean }> {
  const config = await getSmsConfig();

  if (!config || !config.enabled || !config.api_key) {
    console.log(`[sms/dev] to=${to}: ${text}`);
    return { queued: true, dev: true };
  }

  try {
    switch (config.provider) {
      case 'twilio':
        return await sendTwilioSms(config, to, text);
      case 'aws':
        return await sendAwsSms(config, to, text);
      case 'ippanel':
        return await sendIppanelSms(config, to, text);
      default:
        console.log(`[sms/dev] Unknown provider ${config.provider || 'none'}, logging only. to=${to}: ${text}`);
        return { queued: true, dev: true };
    }
  } catch (error) {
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
