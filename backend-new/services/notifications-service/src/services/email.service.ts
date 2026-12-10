import { getDatabase } from '@shared/database/connection';
import { i18nService } from '@shared/i18n/i18n.service';

const getAppUrl = (): string =>
  (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'https://a1platform.com').replace(/\/$/, '');

const withTextLink = (message: string): string =>
  /https?:\/\//i.test(message) ? message : `${message.trim()}\n${getAppUrl()}`;

const withHtmlLink = (html: string): string =>
  /https?:\/\//i.test(html) ? html : `${html}<p><a href="${getAppUrl()}">Open A1 Platform</a></p>`;

class EmailService {
  private transporter: any = null;
  private smtpConfig: any = null;
  private emailLogsTablePromise: Promise<void> | null = null;

  async ensureEmailLogsTable(): Promise<void> {
    if (!this.emailLogsTablePromise) {
      this.emailLogsTablePromise = (async () => {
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
        this.emailLogsTablePromise = null;
        throw error;
      });
    }
    return this.emailLogsTablePromise;
  }

  private async recordEmail(to: string, subject: string | undefined, message: string, status: 'success' | 'failed' | 'simulated', error?: unknown): Promise<void> {
    try {
      await this.ensureEmailLogsTable();
      await getDatabase().query(
        'INSERT INTO email_logs (recipient, subject, message, status, error) VALUES ($1, $2, $3, $4, $5)',
        [String(to || '').slice(0, 320), subject ? String(subject).slice(0, 1000) : null, String(message || '').slice(0, 10000), status, error ? String(error instanceof Error ? error.message : error).slice(0, 1000) : null]
      );
    } catch (logError) {
      console.error('[email] Failed to save email log:', logError);
    }
  }

  private async loadSmtpConfig(): Promise<any> {
    try {
      const result = await getDatabase().query("SELECT value FROM system_settings WHERE key = 'smtp_config' LIMIT 1");
      if (result.rows.length > 0 && result.rows[0].value) {
        return result.rows[0].value;
      }
    } catch (error) {
      console.warn('[EmailService] Failed to load SMTP config from DB:', error);
    }
    return null;
  }

  private async getTransporter(): Promise<any> {
    if (!this.transporter) {
      const dbConfig = await this.loadSmtpConfig();
      const host = dbConfig?.host || process.env.SMTP_HOST || process.env.EMAIL_HOST;
      const port = parseInt(dbConfig?.port || process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
      const user = dbConfig?.user || process.env.SMTP_USER || process.env.EMAIL_USER;
      const pass = dbConfig?.pass || process.env.SMTP_PASS || process.env.EMAIL_PASS;
      const from = dbConfig?.from || process.env.EMAIL_FROM;

      this.smtpConfig = { host, port, user, pass, from };

      if (host && user && pass) {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const nodemailer = require('nodemailer');
        this.transporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
        });
      } else {
        console.warn('[EmailService] SMTP credentials not configured. Emails will be logged only.');
      }
    }

    return this.transporter;
  }

  async reloadSmtpConfig(): Promise<void> {
    this.transporter = null;
    this.smtpConfig = null;
    await this.getTransporter();
  }

  async getSmtpConfig(): Promise<any> {
    if (this.smtpConfig) {
      return { ...this.smtpConfig };
    }
    const dbConfig = await this.loadSmtpConfig();
    if (dbConfig) {
      this.smtpConfig = { ...dbConfig };
      return { ...this.smtpConfig };
    }
    const host = process.env.SMTP_HOST || process.env.EMAIL_HOST;
    const port = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const from = process.env.EMAIL_FROM;
    this.smtpConfig = { host, port, user, pass, from };
    return { ...this.smtpConfig };
  }

  async sendMail({ to, subject, text, html }: { to: string; subject: string; text?: string; html?: string }): Promise<void> {
    const transporter = await this.getTransporter();
    const from = this.smtpConfig?.from || process.env.EMAIL_FROM || 'noreply@a1platform.com';
    const linkedText = text ? withTextLink(text) : undefined;
    const linkedHtml = html ? withHtmlLink(html) : undefined;

    if (!transporter) {
      console.log(`[EmailService] Would send email to ${to}: ${subject}\n${linkedText || linkedHtml}`);
      await this.recordEmail(to, subject, text || html || '', 'simulated');
      return;
    }

    try {
      await transporter.sendMail({
        from,
        to,
        subject,
        text: linkedText || linkedHtml,
        html: linkedHtml,
      });
    } catch (error) {
      await this.recordEmail(to, subject, text || html || '', 'failed', error);
      throw error;
    }
    await this.recordEmail(to, subject, text || html || '', 'success');
    console.log(`[EmailService] Sent email to ${to}: ${subject}`);
  }

  async sendInboxNotification(email: string, inboxItem: any): Promise<void> {
    const message = inboxItem.message || i18nService.t('notification.inbox_message');
    const subject = inboxItem.content_name || i18nService.t('notification.inbox_subject');

    if (!(await this.getTransporter())) {
      console.log(`[EmailService] Would send inbox notification to ${email}: ${subject}`);
      await this.recordEmail(email, subject, message, 'simulated');
      return;
    }

    try {
      await (await this.getTransporter()).sendMail({
        from: this.smtpConfig?.from || process.env.EMAIL_FROM || 'noreply@a1platform.com',
        to: email,
        subject,
        text: withTextLink(message),
      });
      await this.recordEmail(email, subject, message, 'success');
      console.log(`[EmailService] Sent inbox notification to ${email}`);
    } catch (error) {
      await this.recordEmail(email, subject, message, 'failed', error);
      console.error('[EmailService] Failed to send inbox notification:', error);
    }
  }

  async sendAssignmentEmail(email: string, assignment: any): Promise<void> {
    const subject = `${i18nService.t('notification.assignment_subject')}: ${assignment.role || 'Team Member'}`;
    const message = assignment.message || i18nService.t('notification.assignment_message');

    if (!(await this.getTransporter())) {
      console.log(`[EmailService] Would send assignment email to ${email}: ${subject}`);
      await this.recordEmail(email, subject, message, 'simulated');
      return;
    }

    try {
      await (await this.getTransporter()).sendMail({
        from: this.smtpConfig?.from || process.env.EMAIL_FROM || 'noreply@a1platform.com',
        to: email,
        subject,
        text: withTextLink(message),
      });
      await this.recordEmail(email, subject, message, 'success');
      console.log(`[EmailService] Sent assignment email to ${email}`);
    } catch (error) {
      await this.recordEmail(email, subject, message, 'failed', error);
      console.error('[EmailService] Failed to send assignment email:', error);
    }
  }

  async sendFollowNotification(email: string, follower: any): Promise<void> {
    const subject = i18nService.t('notification.follower_subject');
    const message = i18nService.t('notification.follow_message', undefined, { name: follower.name || i18nService.t('notification.someone') });

    if (!(await this.getTransporter())) {
      console.log(`[EmailService] Would send follow notification to ${email}: ${subject}`);
      await this.recordEmail(email, subject, message, 'simulated');
      return;
    }

    try {
      await (await this.getTransporter()).sendMail({
        from: this.smtpConfig?.from || process.env.EMAIL_FROM || 'noreply@a1platform.com',
        to: email,
        subject,
        text: withTextLink(message),
      });
      await this.recordEmail(email, subject, message, 'success');
      console.log(`[EmailService] Sent follow notification to ${email}`);
    } catch (error) {
      await this.recordEmail(email, subject, message, 'failed', error);
      console.error('[EmailService] Failed to send follow notification:', error);
    }
  }

  async sendCommentNotification(email: string, comment: any): Promise<void> {
    const subject = i18nService.t('notification.comment_subject');
    const message = comment.text || i18nService.t('notification.comment_message');

    if (!(await this.getTransporter())) {
      console.log(`[EmailService] Would send comment notification to ${email}: ${subject}`);
      await this.recordEmail(email, subject, message, 'simulated');
      return;
    }

    try {
      await (await this.getTransporter()).sendMail({
        from: this.smtpConfig?.from || process.env.EMAIL_FROM || 'noreply@a1platform.com',
        to: email,
        subject,
        text: withTextLink(message),
      });
      await this.recordEmail(email, subject, message, 'success');
      console.log(`[EmailService] Sent comment notification to ${email}`);
    } catch (error) {
      await this.recordEmail(email, subject, message, 'failed', error);
      console.error('[EmailService] Failed to send comment notification:', error);
    }
  }
}

export default new EmailService();
