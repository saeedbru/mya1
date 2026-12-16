import {
  initMailer,
  sendEmail,
  sendInboxNotification,
  reloadSmtpConfig,
  getSmtpConfig,
  type SendEmailOptions,
} from '@shared/services/email.service';
import { getDatabase } from '@shared/database/connection';

class EmailServiceAdapter {
  async sendMail(options: SendEmailOptions): Promise<void> {
    const result = await sendEmail(options);
    if (!result.queued || result.error) {
      throw new Error(result.error || 'Failed to send email');
    }
  }

  async sendInboxNotification(email: string, inboxItem: any, locale?: any): Promise<void> {
    return sendInboxNotification(email, inboxItem, locale);
  }

  async getSmtpConfig(): Promise<any> {
    return getSmtpConfig();
  }

  async reloadSmtpConfig(): Promise<void> {
    return reloadSmtpConfig();
  }

  async ensureEmailLogsTable(): Promise<void> {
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
  }
}

const emailService = new EmailServiceAdapter();

export { initMailer };
export default emailService;