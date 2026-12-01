import nodemailer from 'nodemailer';

let transporter: any = null;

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
  if (!to) return { queued: false };
  if (!transporter) {
    console.log(`[mailer/dev] to=${to} subject=${subject}\n${html}`);
    return { queued: true, dev: true };
  }
  try {
    const from = process.env.MAIL_FROM || process.env.SMTP_USER;
    await transporter.sendMail({ from, to, subject, html });
    return { queued: true };
  } catch (e: any) {
    console.error('[mailer] send failed, falling back to console log:', e?.message || e);
    console.log(`[mailer/fallback] to=${to} subject=${subject}\n${html}`);
    return { queued: false, dev: true, error: String(e?.message || e) };
  }
}
