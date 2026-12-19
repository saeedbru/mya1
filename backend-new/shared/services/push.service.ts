import { getDatabase } from '../database/connection';
import { i18nService, Locale } from '../i18n/i18n.service';
import { detectEmailLocale } from './email-template.service';
import { enqueuePushRetry } from './notification-queue.service';

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: PushSubscriptionKeys;
  expirationTime?: number | null;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
}

export interface InboxPushItem {
  toUserId: string;
  type?: string;
  title?: string;
  message: string;
  messageFa?: string | null;
  locale?: Locale;
  url?: string;
}

const TYPE_TO_PUSH_PREFERENCE: Record<string, string> = {
  project: 'projectUpdates',
  projectAssignment: 'projectUpdates',
  resource: 'projectUpdates',
  marketplace_purchase: 'projectUpdates',
  marketplace_reservation: 'projectUpdates',
  activity: 'activityReminders',
  teamAssignment: 'activityReminders',
  activityProjectLink: 'activityReminders',
  follow: 'mentions',
  comment: 'comments',
  conversation: 'mentions',
};

class PushNotificationService {
  private tableReady: Promise<void> | null = null;
  private vapidConfiguredFor: string | null = null;

  private async ensureTable(): Promise<void> {
    if (!this.tableReady) {
      this.tableReady = (async () => {
        const db = getDatabase();
        await db.query(
          `CREATE TABLE IF NOT EXISTS push_subscriptions (
            id BIGSERIAL PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            endpoint TEXT NOT NULL UNIQUE,
            p256dh TEXT NOT NULL,
            auth TEXT NOT NULL,
            user_agent TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )`
        );
        await db.query('CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id)');
        await db.query(
          `CREATE TABLE IF NOT EXISTS push_logs (
            id BIGSERIAL PRIMARY KEY,
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            subscription_id BIGINT REFERENCES push_subscriptions(id) ON DELETE SET NULL,
            title TEXT,
            body TEXT NOT NULL DEFAULT '',
            status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'simulated', 'expired')),
            error TEXT,
            attempts INT NOT NULL DEFAULT 1,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )`
        );
        await db.query('CREATE INDEX IF NOT EXISTS idx_push_logs_user_id ON push_logs(user_id)');
        await db.query('CREATE INDEX IF NOT EXISTS idx_push_logs_created_at ON push_logs(created_at DESC)');
      })();
    }
    return this.tableReady;
  }

  getVapidPublicKey(): string | null {
    return process.env.VAPID_PUBLIC_KEY || null;
  }

  isPushConfigured(): boolean {
    return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  }

  async saveSubscription(userId: string, subscription: PushSubscriptionInput, userAgent?: string): Promise<void> {
    await this.ensureTable();
    const db = getDatabase();
    await db.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (endpoint) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth,
         user_agent = EXCLUDED.user_agent,
         updated_at = NOW()`,
      [userId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth, userAgent || null]
    );
  }

  async deleteSubscription(userId: string, endpoint: string): Promise<void> {
    await this.ensureTable();
    const db = getDatabase();
    await db.query('DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2', [userId, endpoint]);
  }

  private configureVapid(webpush: any): void {
    const publicKey = process.env.VAPID_PUBLIC_KEY as string;
    const privateKey = process.env.VAPID_PRIVATE_KEY as string;
    const signature = `${publicKey}:${privateKey}`;
    if (this.vapidConfiguredFor !== signature) {
      webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:support@a1platform.com', publicKey, privateKey);
      this.vapidConfiguredFor = signature;
    }
  }

  private async recordPushLog(
    userId: string,
    subscriptionId: number | null,
    payload: PushPayload,
    status: 'success' | 'failed' | 'simulated' | 'expired',
    error?: unknown,
    attempts = 1
  ): Promise<void> {
    try {
      const db = getDatabase();
      await db.query(
        'INSERT INTO push_logs (user_id, subscription_id, title, body, status, error, attempts) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [
          userId,
          subscriptionId,
          payload.title || null,
          String(payload.body || '').slice(0, 2000),
          status,
          error ? String((error as any)?.message || error).slice(0, 1000) : null,
          attempts,
        ]
      );
    } catch (logError) {
      console.error('[PushService] Failed to record push log:', logError);
    }
  }

  async sendPushToUser(
    userId: string,
    payload: PushPayload,
    options: { fromQueue?: boolean } = {}
  ): Promise<{ sent: number; simulated: boolean; failed: number }> {
    await this.ensureTable();
    const db = getDatabase();
    const result = await db.query(
      'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = $1',
      [userId]
    );

    if (!this.isPushConfigured()) {
      console.log('[PushService] Web Push not configured (VAPID keys missing); simulated send:', {
        userId,
        subscriptions: result.rows.length,
        title: payload.title,
      });
      for (const row of result.rows) {
        await this.recordPushLog(userId, row.id, payload, 'simulated');
      }
      return { sent: 0, simulated: true, failed: 0 };
    }

    if (result.rows.length === 0) {
      return { sent: 0, simulated: false, failed: 0 };
    }

    const webpush = require('web-push');
    this.configureVapid(webpush);
    const body = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/inbox',
      icon: payload.icon || '/logo.svg',
    });

    let sent = 0;
    let failed = 0;
    for (const row of result.rows) {
      let attempts = 0;
      let delivered = false;
      while (attempts < 2 && !delivered) {
        attempts += 1;
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
            body
          );
          delivered = true;
          sent += 1;
          await this.recordPushLog(userId, row.id, payload, 'success', undefined, attempts);
        } catch (error: any) {
          if (error?.statusCode === 410 || error?.statusCode === 404) {
            await this.recordPushLog(userId, row.id, payload, 'expired', error, attempts);
            await db.query('DELETE FROM push_subscriptions WHERE id = $1', [row.id]).catch(() => undefined);
            break;
          }
          if (attempts >= 2) {
            failed += 1;
            await this.recordPushLog(userId, row.id, payload, 'failed', error, attempts);
            console.error('[PushService] Failed to send push notification:', error?.message || error);
          } else {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
    }

    if (failed > 0 && !options.fromQueue) {
      await enqueuePushRetry({ userId, payload });
    }

    return { sent, simulated: false, failed };
  }

  private async getRecipientSettings(userId: string): Promise<any | null> {
    try {
      const db = getDatabase();
      const result = await db.query(
        `SELECT settings.value, users.phone
         FROM users
         LEFT JOIN settings ON settings.user_id = users.id
           AND settings.scope = 'user' AND settings.key = 'user_settings'
         WHERE users.id = $1
         LIMIT 1`,
        [userId]
      );
      if (result.rows.length === 0) return null;
      const value = result.rows[0].value;
      const settings = typeof value === 'string' ? JSON.parse(value) : value;
      return { ...(settings || {}), phone: result.rows[0].phone };
    } catch {
      return null;
    }
  }

  async notifyInboxItem(
    item: InboxPushItem,
    options: { fromQueue?: boolean } = {}
  ): Promise<{ sent: number; simulated: boolean; failed: number }> {
    const settings = await this.getRecipientSettings(item.toUserId);
    const pushSettings = settings?.notifications?.push;
    if (pushSettings) {
      const field = TYPE_TO_PUSH_PREFERENCE[item.type || ''] || 'systemAlerts';
      if (pushSettings[field] === false) {
        return { sent: 0, simulated: false, failed: 0 };
      }
    }

    const locale = settings?.phone && (settings.phone.startsWith('+98') || settings.phone.startsWith('98'))
      ? 'fa'
      : item.locale || (settings?.language === 'fa' || settings?.language === 'en'
      ? settings.language
      : detectEmailLocale(item.messageFa || undefined, item.message));
    const body = locale === 'fa' ? (item.messageFa || item.message) : item.message;
    const title = item.title || i18nService.t('notification.generic_notification', locale);

    return this.sendPushToUser(item.toUserId, { title, body, url: item.url || '/inbox' }, options);
  }
}

export const pushNotificationService = new PushNotificationService();
export default pushNotificationService;
