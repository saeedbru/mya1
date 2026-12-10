import nodemailer from 'nodemailer';
import { getDatabase } from '@shared/database/connection';

let transporter: any = null;
let emailLogsTablePromise: Promise<void> | null = null;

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

async function recordEmail(to: string, subject: string, message: string, status: 'success' | 'failed' | 'simulated', error?: unknown): Promise<void> {
  try {
    await ensureEmailLogsTable();
    await getDatabase().query(
      'INSERT INTO email_logs (recipient, subject, message, status, error) VALUES ($1, $2, $3, $4, $5)',
      [String(to || '').slice(0, 320), subject ? String(subject).slice(0, 1000) : null, String(message || '').slice(0, 10000), status, error ? String(error instanceof Error ? error.message : error).slice(0, 1000) : null]
    );
  } catch (logError) {
    console.error('[mailer] Failed to save email log:', logError);
  }
}

export async function initMailer() {
  try {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) {
      console.warn('[mailer] SMTP env not set; emails will be logged only');
      transporter = null;
      return;
    }
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  } catch (e) {
    console.error('[mailer] init failed', e);
    transporter = null;
  }
}

export async function sendEmail(to: string, subject: string, html: string) {
  const appUrl = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');
  const linkedHtml = /https?:\/\//i.test(html)
    ? html
    : `${html}<p><a href="${appUrl}">ورود به پلتفرم A1</a></p>`;
  if (!to) return { queued: false };
  if (!transporter) {
    console.log(`[mailer/dev] to=${to} subject=${subject}\n${linkedHtml}`);
    await recordEmail(to, subject, html, 'simulated');
    return { queued: true, dev: true };
  }
  try {
    const from = process.env.MAIL_FROM || process.env.SMTP_USER;
    await transporter.sendMail({ from, to, subject, html: linkedHtml });
    await recordEmail(to, subject, html, 'success');
    return { queued: true };
  } catch (e: any) {
    console.error('[mailer] send failed, falling back to console log:', e?.message || e);
    console.log(`[mailer/fallback] to=${to} subject=${subject}\n${linkedHtml}`);
    await recordEmail(to, subject, html, 'failed', e);
    return { queued: false, dev: true, error: String(e?.message || e) };
  }
}
