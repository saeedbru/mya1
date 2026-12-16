import { Request, Response, NextFunction } from 'express';
import inboxService from '../services/inbox.service';
import networkService from '../services/network.service';
import emailService from '../services/email.service';
import { getDatabase } from '@shared/database/connection';
import {
  CreateInboxItemData,
  UpdateInboxItemData,
} from '../types/notifications.types';
import {
  createInboxItemSchema,
  updateInboxItemSchema,
  followUserSchema,
  followListQuerySchema,
} from '../validators/notifications.validator';
import { i18nService } from '@shared/i18n/i18n.service';
import pushNotificationService from '@shared/services/push.service';
import { getRecipientLocale } from '@shared/services/inbox.service';

const LOOKS_LIKE_KEY = /^[a-zA-Z0-9_.]+$/;

const maybeTranslate = (value: string | undefined, locale: string, targetLocale?: string): string | undefined => {
  if (!value) return value;

  if (LOOKS_LIKE_KEY.test(value) && value.includes('.')) {
    return i18nService.t(value, (targetLocale || locale) as any);
  }

  if (value.includes('{{')) {
    console.warn(
      `[NotificationsController] Detected raw i18n template stored in DB for locale=${locale}: ${value.substring(0, 120)}`
    );
    return i18nService.t('notification.generic_notification', (targetLocale || locale) as any) || value;
  }

  return value;
};

const renderTemplateFields = (item: any, locale: string): any => {
  if (!item?.template_key) return item;
  let params: Record<string, any> = {};
  try {
    params = typeof item.template_params === 'string'
      ? JSON.parse(item.template_params || '{}')
      : (item.template_params || {});
  } catch {
    return item;
  }

  const renderedMessage = i18nService.t(item.template_key, locale as any, params);
  const renderedFa = i18nService.t(item.template_key, 'fa', params);
  if (renderedMessage === item.template_key || renderedMessage.includes('{{')) {
    return item;
  }

  const titleKey = item.template_key.replace(/_message$/, '_title');
  const renderedTitle = titleKey !== item.template_key
    ? i18nService.t(titleKey, locale as any)
    : null;

  return {
    ...item,
    message: renderedMessage,
    message_fa: renderedFa === item.template_key || renderedFa.includes('{{') ? item.message_fa : renderedFa,
    ...(renderedTitle && renderedTitle !== titleKey && (item.title || item.content_name) ? { title: renderedTitle } : {}),
  };
};

class NotificationsController {
  async getHealth(_req: Request, res: Response): Promise<void> {
    res.json({
      status: 'healthy',
      service: 'notifications-service',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  }

  async getPushPublicKey(_req: Request, res: Response): Promise<void> {
    res.json({ publicKey: pushNotificationService.getVapidPublicKey() });
  }

  async subscribePush(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { endpoint, keys } = req.body || {};
      if (!endpoint || !keys?.p256dh || !keys?.auth) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Push subscription endpoint and keys are required' });
        return;
      }

      await pushNotificationService.saveSubscription(userId, { endpoint, keys }, req.headers['user-agent']);
      res.status(201).json({ subscription: { endpoint } });
    } catch (error) {
      next(error);
    }
  }

  async unsubscribePush(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { endpoint } = req.body || {};
      if (!endpoint) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Push subscription endpoint is required' });
        return;
      }

      await pushNotificationService.deleteSubscription(userId, endpoint);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }

  async getInbox(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const statusParam = req.query.status === 'unread' || req.query.status === 'read' ? req.query.status : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const locale = (req as any).locale || 'en';
      const items = await inboxService.getInbox(userId, limit, offset, statusParam, search);
      const translated = Array.isArray(items)
        ? items.map((item: any) => {
            const templated = renderTemplateFields(item, locale);
            return {
              ...templated,
              message: maybeTranslate(templated.message, locale, locale),
              message_fa: maybeTranslate(templated.message_fa, locale, 'fa'),
            };
          })
        : items;
      res.json(translated);
    } catch (error) {
      next(error);
    }
  }

  async getInboxItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { id } = req.params;
      const locale = (req as any).locale || 'en';
      const item = await inboxService.getInboxItem(userId, id);
      if (!item) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Inbox item not found' });
        return;
      }
      const templated = renderTemplateFields(item, locale);
      const translated = {
        ...templated,
        message: maybeTranslate(templated.message, locale, locale),
        message_fa: maybeTranslate(templated.message_fa, locale, 'fa'),
      };
      res.json(translated);
    } catch (error) {
      next(error);
    }
  }

  async createInboxItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { error, value } = createInboxItemSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const data: CreateInboxItemData = value;
      const locale = (req as any).locale || 'en';

      const translated: CreateInboxItemData = {
        ...data,
        message: maybeTranslate(data.message, locale, locale),
        message_fa: maybeTranslate(data.message_fa, locale, 'fa'),
        locale: data.locale || (await getRecipientLocale(data.to_user_id, locale === 'fa' ? 'fa' : 'en')),
      };

      const item = await inboxService.createInboxItem(translated, data.to_user_id);

      if (data.to_email && item) {
        const settings = await inboxService.getUserNotificationSettings(data.to_user_id);
        if (inboxService.isEmailNotificationEnabled(settings, data.type)) {
          emailService.sendInboxNotification(data.to_email, item, locale === 'fa' ? 'fa' : 'en').catch((emailErr) => {
            console.error('[NotificationsController] Failed to send email notification:', emailErr);
          });
        } else {
          console.log(`[NotificationsController] Email notification skipped for user ${data.to_user_id}, type: ${data.type}`);
        }
      }

      if (item) {
        void pushNotificationService
          .notifyInboxItem({
            toUserId: data.to_user_id,
            type: data.type,
            title: (item as any).content_name || undefined,
            message: translated.message || '',
            messageFa: translated.message_fa,
          })
          .catch((pushErr) => {
            console.error('[NotificationsController] Failed to send push notification:', pushErr);
          });
      }

      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  }

  async updateInboxItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id } = req.params;
      const { error, value } = updateInboxItemSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const data: UpdateInboxItemData = value;
      const item = await inboxService.updateInboxItem(userId || '', id, data);
      if (!item) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Inbox item not found' });
        return;
      }
      res.json(item);
    } catch (error) {
      next(error);
    }
  }

  async deleteInboxItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id } = req.params;
      const deleted = await inboxService.deleteInboxItem(userId || '', id);
      if (!deleted) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Inbox item not found' });
        return;
      }
      res.json({ message: 'Inbox item deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id } = req.params;
      const item = await inboxService.markAsRead(userId || '', id);
      if (!item) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Inbox item not found' });
        return;
      }
      res.json(item);
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const count = await inboxService.markAllAsRead(userId || '');
      res.json({ message: 'All items marked as read', count });
    } catch (error) {
      next(error);
    }
  }

  async getUnreadCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const count = await inboxService.getUnreadCount(userId || '');
      res.json({ count });
    } catch (error) {
      next(error);
    }
  }

  async getInboxStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const stats = await inboxService.getInboxStats(userId || '');
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }

  async cleanupStaleItems(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const olderThanDays = parseInt(req.body.olderThanDays as string) || 30;
      const count = await inboxService.cleanupStaleItems(userId || '', olderThanDays);
      res.json({ message: 'Stale items cleaned up', count });
    } catch (error) {
      next(error);
    }
  }

  async followUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = followUserSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const follow = await networkService.followUser(userId, value.userId);
      res.status(201).json(follow);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Cannot follow yourself')) {
        res.status(400).json({ error: 'BAD_REQUEST', message: error.message });
        return;
      }
      next(error);
    }
  }

  async unfollowUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { userId: followingId } = req.params;
      const deleted = await networkService.unfollowUser(userId, followingId);
      if (!deleted) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Follow relationship not found' });
        return;
      }
      res.json({ message: 'Unfollowed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getFollowers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = followListQuerySchema.validate(req.query);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const followers = await networkService.getFollowers(userId, value.limit, value.offset);
      res.json(followers);
    } catch (error) {
      next(error);
    }
  }

  async getFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = followListQuerySchema.validate(req.query);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const following = await networkService.getFollowing(userId, value.limit, value.offset);
      res.json(following);
    } catch (error) {
      next(error);
    }
  }

  async getSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 20;
      const suggestions = await networkService.getSuggestions(userId, limit);
      res.json(suggestions);
    } catch (error) {
      next(error);
    }
  }

  async getUserProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentUserId = (req as any).user?.userId;
      const { userId } = req.params;

      if (!userId) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'userId is required' });
        return;
      }

      const profile = await networkService.getUserProfile(currentUserId || '', userId);
      if (!profile) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' });
        return;
      }
      res.json(profile);
    } catch (error) {
      next(error);
    }
  }

  async adminSendEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      const { to, subject, text, html } = req.body || {};
      if (!to || !subject || (!text && !html)) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'to, subject and text/html are required' });
        return;
      }
      try {
        await emailService.sendMail({ to, subject, text, html });
      } catch (sendError) {
        const detail = sendError instanceof Error ? sendError.message : 'Unknown error';
        console.error('[NotificationsController] Failed to send email:', detail);
        const isAuthError = /535|Username and Password not accepted|BadCredentials|EAUTH|Invalid login/i.test(detail);
        res.status(502).json({
          error: 'EMAIL_SEND_FAILED',
          message: isAuthError
            ? 'SMTP authentication failed. Check the username (must be a valid Gmail address) and use a Gmail App Password.'
            : `Failed to send email: ${detail}`,
        });
        return;
      }
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async getAdminEmailLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      await emailService.ensureEmailLogsTable();
      const result = await getDatabase().query(
        'SELECT id, recipient, subject, message, status, error, created_at FROM email_logs ORDER BY created_at DESC LIMIT 200'
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getSmtpConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      const config = await emailService.getSmtpConfig();
      res.json({
        host: config.host || '',
        port: config.port || 587,
        user: config.user || '',
        pass: config.pass ? '********' : '',
        from: config.from || '',
      });
    } catch (error) {
      next(error);
    }
  }

  async setSmtpConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      const { host, port, user: smtpUser, pass, from } = req.body || {};
      if (!host || !smtpUser || !pass) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'host, user and pass are required' });
        return;
      }
      const db = getDatabase();
      await db.query(
        `INSERT INTO system_settings (key, value) VALUES ('smtp_config', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()`,
        [JSON.stringify({ host, port: port || 587, user: smtpUser, pass, from: from || '' })]
      );
      await emailService.reloadSmtpConfig();
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

export default new NotificationsController();
