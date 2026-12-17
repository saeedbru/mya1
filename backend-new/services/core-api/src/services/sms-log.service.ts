import { getDatabase } from '@shared/database/connection';

export async function recordSmsLog(
  recipient: string,
  message: string,
  status: 'success' | 'failed' | 'simulated',
  error?: unknown,
  templateKey?: string,
  locale = 'fa',
  fromNumber = ''
): Promise<void> {
  try {
    await getDatabase().query(
      `INSERT INTO sms_logs (recipient, message, status, error, template_key, locale, from_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [recipient, message, status, error ? String((error as { message?: unknown })?.message || error) : null, templateKey || null, locale, fromNumber || null]
    );
  } catch (logError) {
    console.error('[SmsLog] Failed to record sms log:', logError);
  }
}
