import { Pool } from 'pg';
import { getDatabase } from '../database/connection';
import { i18nService, Locale } from '../i18n/i18n.service';
import pushNotificationService, { type InboxPushItem } from './push.service';
import { translateRoleLabel } from './inbox-template.service';

export type InboxType = 'activity' | 'project' | 'resource' | 'projectAssignment' | 'follow' | 'activityProjectLink' | 'role_assignment' | 'dm' | 'invitation' | 'notification' | 'request' | 'conversation' | 'teamAssignment';

export interface CreateInboxItemData {
  type: InboxType;
  item_id?: string;
  role?: string;
  to_email?: string;
  to_user_id: string;
  from_email?: string;
  from_user_id?: string;
  message?: string;
  message_fa?: string;
  meta?: Record<string, any>;
  content_name?: string;
  legal_user_name?: string;
  roles?: string[];
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  template_key?: string;
  template_params?: Record<string, any>;
  locale?: string;
  title?: string;
}

export interface UpdateInboxItemData {
  message?: string;
  message_fa?: string;
  meta?: Record<string, any>;
  role?: string;
}

export interface InboxStats {
  total: number;
  unread: number;
  read: number;
  archived: number;
  by_type: Record<InboxType, number>;
}

export async function getUserSettingsValue(userId: string): Promise<any | null> {
  try {
    const db = getDatabase();
    const result = await db.query(
      "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
      [userId]
    );
    if (result.rows.length === 0) return null;
    const value = result.rows[0].value;
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return null;
  }
}

export function isIranianPhone(phone: string | null | undefined): boolean {
  return Boolean(phone && (phone.startsWith('+98') || phone.startsWith('98')));
}

export async function isIranianPhoneUser(userId: string): Promise<boolean> {
  const db = getDatabase();
  const result = await db.query('SELECT phone FROM users WHERE id = $1 LIMIT 1', [userId]);
  return isIranianPhone(result.rows[0]?.phone);
}

export async function getRecipientLocale(userId: string, fallback: Locale): Promise<Locale> {
  try {
    const db = getDatabase();
    const result = await db.query('SELECT locale, phone FROM users WHERE id = $1 LIMIT 1', [userId]);
    if (isIranianPhone(result.rows[0]?.phone)) return 'fa';
    const locale = result.rows[0]?.locale;
    if (locale === 'fa' || locale === 'en') return locale;
  } catch {
    // users.locale may not exist before migration 092 is applied
  }
  const settings = await getUserSettingsValue(userId);
  if (settings?.language === 'fa' || settings?.language === 'en') return settings.language;
  return fallback;
}

const SMS_TYPE_TO_FIELD: Record<string, string> = {
  project: 'projectUpdates',
  projectAssignment: 'projectUpdates',
  resource: 'projectUpdates',
  marketplace_purchase: 'projectUpdates',
  marketplace_reservation: 'projectUpdates',
  activity: 'activityReminders',
  teamAssignment: 'activityReminders',
  activityProjectLink: 'activityReminders',
  follow: 'mentions',
  conversation: 'mentions',
  dm: 'mentions',
  mention: 'mentions',
  comment: 'comments',
};

const EMAIL_TYPE_TO_FIELD: Record<string, string> = {
  project: 'projectUpdates',
  projectAssignment: 'projectUpdates',
  resource: 'projectUpdates',
  activity: 'activityReminders',
  teamAssignment: 'activityReminders',
  activityProjectLink: 'activityReminders',
};

const IN_APP_TYPE_TO_FIELD: Record<string, string> = {
  project: 'projectUpdates',
  projectAssignment: 'projectUpdates',
  resource: 'projectUpdates',
  activity: 'activityReminders',
  teamAssignment: 'activityReminders',
  activityProjectLink: 'activityReminders',
};

export async function isInAppEnabledForUser(userId: string, type: string): Promise<boolean> {
  const settings = await getUserSettingsValue(userId);
  const field = IN_APP_TYPE_TO_FIELD[type] || 'systemAlerts';
  return settings?.notifications?.inApp?.[field] !== false;
}

export async function isEmailEnabledForUser(userId: string, type: string): Promise<boolean> {
  const settings = await getUserSettingsValue(userId);
  const field = EMAIL_TYPE_TO_FIELD[type] || 'systemAlerts';
  return settings?.notifications?.email?.[field] !== false;
}

export async function isSmsEnabledForUser(userId: string, type: string): Promise<boolean> {
  const settings = await getUserSettingsValue(userId);
  const field = SMS_TYPE_TO_FIELD[type] || 'systemAlerts';
  if (!settings?.notifications?.sms) {
    const defaults: Record<string, boolean> = {
      projectUpdates: true,
      activityReminders: true,
      mentions: false,
      comments: false,
      systemAlerts: true,
    };
    return defaults[field] !== false;
  }
  return settings.notifications.sms[field] !== false;
}

class InboxService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  private dispatchPush(item: InboxPushItem): void {
    void pushNotificationService.notifyInboxItem(item).catch((error) => {
      console.error('[InboxService] Push notification failed:', error);
    });
  }

  async createResourceAssignmentNotification(
    resourceId: string,
    resourceTitle: string,
    toUserId: string,
    toEmail: string,
    fromUserId: string | null,
    fromEmail: string | null,
    fromUserName: string | null,
    role: string,
    locale: Locale = 'en'
  ): Promise<void> {
    try {
      if (toUserId && fromUserId && toUserId === fromUserId) return;
      const fromUser = fromUserName || fromEmail || fromUserId || i18nService.t('system', locale);
      const title = resourceTitle || i18nService.t('untitled', locale);
      const roleMsg = translateRoleLabel(role, locale);
      const roleMsgFa = translateRoleLabel(role, 'fa');
      const message = i18nService.t('notification.user_assigned_resource', locale, {
        userName: fromUser,
        resourceName: title,
        role: roleMsg
      });
      const messageFa = i18nService.t('notification.user_assigned_resource', 'fa', {
        userName: fromUser,
        resourceName: title,
        role: roleMsgFa
      });
      
      const recipientLocale = await getRecipientLocale(toUserId, locale);
      if (await isInAppEnabledForUser(toUserId, 'resource')) {
        await this.db.query(
          `INSERT INTO inbox (type, item_id, role, to_user_id, to_email, from_user_id, from_email, message, message_fa, template_key, template_params, locale)
           VALUES ('resource', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            resourceId,
            role,
            toUserId,
            toEmail,
            fromUserId,
            fromEmail,
            message,
            messageFa,
            'notification.user_assigned_resource',
            JSON.stringify({ userName: fromUser, resourceName: title, role }),
            recipientLocale
          ]
        );
      }
      
      this.dispatchPush({ toUserId, type: 'resource', message, messageFa, locale: recipientLocale });

      console.log(`[InboxService] Created inbox notification for resource ${resourceId} to user ${toUserId}`);
    } catch (error) {
      console.error('[InboxService] Failed to create resource assignment notification:', error);
      throw error;
    }
  }

  async deleteResourceInboxItems(resourceId: string): Promise<number> {
    try {
      const result = await this.db.query(
        'DELETE FROM inbox WHERE type = $1 AND item_id = $2',
        ['resource', resourceId]
      );
      
      const deletedCount = result.rowCount || 0;
      console.log(`[InboxService] Deleted ${deletedCount} inbox items for resource ${resourceId}`);
      return deletedCount;
    } catch (error) {
      console.error('[InboxService] Failed to delete resource inbox items:', error);
      throw error;
    }
  }

  async getUserInbox(userId: string): Promise<any[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM inbox WHERE to_user_id = $1 ORDER BY created_at DESC',
        [userId]
      );
      return result.rows;
    } catch (error) {
      console.error('[InboxService] Failed to get user inbox:', error);
      throw error;
    }
  }

  async syncAssignmentMasking(
    _entityType: 'project' | 'activity' | 'resource' | 'post',
    _entityId: string,
    _targetUserId: string,
    _newMasking: string,
    _role: string | null = null
  ): Promise<void> {
    // Inbox masking removed: masking control belongs to entity team/assignment tabs only.
  }

  async getUserInboxWithMasking(_userId: string, _viewer: any = null, _entities: any[] = []): Promise<any[]> {
    // Inbox masking removed: return plain inbox rows without masking enrichment.
    return this.getUserInbox(_userId);
  }

  async updateResourceAssignmentMasking(
    _resourceId: string,
    _targetUserId: string,
    _newMasking: string,
    _role: string | null = null
  ): Promise<void> {
    // Inbox masking removed: masking control belongs to resource team/assignment tabs only.
  }

  async sendInboxNotification(
    toUserId: string,
    type: string,
    title: string,
    message: string,
    messageFa?: string,
    fromUserId?: string,
    itemId?: string,
    role?: string,
    template?: { key: string; params: Record<string, any> }
  ): Promise<void> {
    try {
      const recipientLocale = await getRecipientLocale(toUserId, /[\u0600-\u06FF]/.test(message) ? 'fa' : 'en');
      await this.db.query(
        `INSERT INTO inbox (type, item_id, role, to_user_id, from_user_id, title, message, message_fa, template_key, template_params, locale)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          type,
          itemId || null,
          role || null,
          toUserId,
          fromUserId || null,
          title,
          message,
          messageFa || null,
          template?.key || null,
          template ? JSON.stringify(template.params) : null,
          recipientLocale
        ]
      );
      
      this.dispatchPush({ toUserId, type, title, message, messageFa, locale: recipientLocale });

      console.log(`[InboxService] Created inbox notification type=${type} to user ${toUserId}`);
    } catch (error) {
      console.error('[InboxService] Failed to send inbox notification:', error);
      throw error;
    }
  }

  async createAssignmentNotification(
    entityType: 'project' | 'activity' | 'resource' | 'teamAssignment',
    entityId: string,
    entityTitle: string,
    toUserId: string,
    toEmail: string,
    fromUserId: string,
    fromEmail: string,
    fromUserName: string | null,
    role: string,
    locale: Locale = 'en'
  ): Promise<void> {
    try {
      if (toUserId && fromUserId && toUserId === fromUserId) return;
      const fromUser = fromUserName || fromEmail || fromUserId || i18nService.t('system', locale);
      const title = entityTitle || i18nService.t('untitled', locale);
      const translationKey = entityType === 'teamAssignment' 
        ? 'notification.user_assigned_to_team'
        : `notification.user_assigned_${entityType}`;
      const paramName = entityType === 'project' ? 'projectName' : entityType === 'activity' ? 'activityName' : entityType === 'resource' ? 'resourceName' : 'activityName';
      const roleMsg = translateRoleLabel(role, locale);
      const roleMsgFa = translateRoleLabel(role, 'fa');
      const message = i18nService.t(translationKey, locale, {
        userName: fromUser,
        [paramName]: title,
        role: roleMsg
      });
      const messageFa = i18nService.t(translationKey, 'fa', {
        userName: fromUser,
        [paramName]: title,
        role: roleMsgFa
      });
      
      const recipientLocale = await getRecipientLocale(toUserId, locale);
      const templateParams = { userName: fromUser, [paramName]: title, role };
      if (await isInAppEnabledForUser(toUserId, entityType)) {
        await this.db.query(
          `INSERT INTO inbox (type, item_id, role, to_user_id, to_email, from_user_id, from_email, message, message_fa, template_key, template_params, locale)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            entityType,
            entityId,
            role,
            toUserId,
            toEmail,
            fromUserId,
            fromEmail,
            message,
            messageFa,
            translationKey,
            JSON.stringify(templateParams),
            recipientLocale
          ]
        );
      }
      
      this.dispatchPush({ toUserId, type: entityType, message, messageFa, locale: recipientLocale });

      console.log(`[InboxService] Created assignment notification for ${entityType} ${entityId} to user ${toUserId}`);
    } catch (error) {
      console.error('[InboxService] Failed to create assignment notification:', error);
      throw error;
    }
  }

  async createFollowNotification(
    toUserId: string,
    fromUserId: string,
    fromEmail: string,
    fromUserName: string | null,
    locale: Locale = 'en'
  ): Promise<void> {
    try {
      const fromUser = fromUserName || fromEmail || fromUserId || i18nService.t('system', locale);
      const message = i18nService.t('notification.follow_notification', locale, {
        userName: fromUser
      });
      const messageFa = i18nService.t('notification.follow_notification', 'fa', {
        userName: fromUser
      });
      
      const recipientLocale = await getRecipientLocale(toUserId, locale);
      await this.db.query(
        `INSERT INTO inbox (type, to_user_id, from_user_id, from_email, message, message_fa, template_key, template_params, locale)
         VALUES ('follow', $1, $2, $3, $4, $5, $6, $7, $8)`,
        [toUserId, fromUserId, fromEmail, message, messageFa, 'notification.follow_notification', JSON.stringify({ userName: fromUser }), recipientLocale]
      );
      
      this.dispatchPush({ toUserId, type: 'follow', message, messageFa, locale: recipientLocale });

      console.log(`[InboxService] Created follow notification from ${fromUserId} to ${toUserId}`);
    } catch (error) {
      console.error('[InboxService] Failed to create follow notification:', error);
      throw error;
    }
  }

  async createConversationAssignmentNotification(
    conversationId: string,
    conversationTitle: string,
    toUserId: string,
    fromUserId: string,
    locale: Locale = 'en'
  ): Promise<void> {
    try {
      const title = conversationTitle || i18nService.t('untitled', locale);
      const message = i18nService.t('notification.user_added_to_conversation', locale, {
        conversationName: title
      });
      const messageFa = i18nService.t('notification.user_added_to_conversation', 'fa', {
        conversationName: title
      });

      const recipientLocale = await getRecipientLocale(toUserId, locale);
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, from_user_id, message, message_fa, template_key, template_params, locale)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          'conversation',
          conversationId,
          toUserId,
          fromUserId,
          message,
          messageFa,
          'notification.user_added_to_conversation',
          JSON.stringify({ conversationName: title }),
          recipientLocale
        ]
      );

      this.dispatchPush({ toUserId, type: 'conversation', message, messageFa, locale: recipientLocale });

      console.log(`[InboxService] Created conversation notification for conversation ${conversationId} to user ${toUserId}`);
    } catch (error) {
      console.error('[InboxService] Failed to create conversation assignment notification:', error);
      throw error;
    }
  }

  async getInbox(userId: string, limit: number, offset: number): Promise<any[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM inbox WHERE to_user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [userId, limit, offset]
      );
      return result.rows;
    } catch (error) {
      console.error('[InboxService] Failed to get inbox:', error);
      throw error;
    }
  }

  async getInboxItem(userId: string, inboxId: string): Promise<any | null> {
    try {
      const result = await this.db.query(
        'SELECT * FROM inbox WHERE id = $1 AND to_user_id = $2 LIMIT 1',
        [inboxId, userId]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.error('[InboxService] Failed to get inbox item:', error);
      throw error;
    }
  }

  async createInboxItem(data: CreateInboxItemData): Promise<any> {
    try {
      const fields: string[] = [];
      const values: any[] = [];
      const placeholders: string[] = [];
      let paramIndex = 1;

      if (data.type !== undefined) {
        fields.push('type');
        values.push(data.type);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.item_id !== undefined) {
        fields.push('item_id');
        values.push(data.item_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.role !== undefined) {
        fields.push('role');
        values.push(data.role);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.to_email !== undefined) {
        fields.push('to_email');
        values.push(data.to_email);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.to_user_id !== undefined) {
        fields.push('to_user_id');
        values.push(data.to_user_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.from_email !== undefined) {
        fields.push('from_email');
        values.push(data.from_email);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.from_user_id !== undefined) {
        fields.push('from_user_id');
        values.push(data.from_user_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.message !== undefined) {
        fields.push('message');
        values.push(data.message);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.message_fa !== undefined) {
        fields.push('message_fa');
        values.push(data.message_fa);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.content_name !== undefined) {
        fields.push('content_name');
        values.push(data.content_name);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.meta !== undefined) {
        fields.push('meta');
        values.push(JSON.stringify(data.meta));
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.legal_user_name !== undefined) {
        fields.push('legal_user_name');
        values.push(data.legal_user_name);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.roles !== undefined) {
        fields.push('roles');
        values.push(data.roles);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.project_id !== undefined) {
        fields.push('project_id');
        values.push(data.project_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.activity_id !== undefined) {
        fields.push('activity_id');
        values.push(data.activity_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.resource_id !== undefined) {
        fields.push('resource_id');
        values.push(data.resource_id);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.template_key !== undefined) {
        fields.push('template_key');
        values.push(data.template_key);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.template_params !== undefined) {
        fields.push('template_params');
        values.push(JSON.stringify(data.template_params));
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.locale !== undefined) {
        fields.push('locale');
        values.push(data.locale);
        placeholders.push(`$${paramIndex++}`);
      }
      if (data.title !== undefined) {
        fields.push('title');
        values.push(data.title);
        placeholders.push(`$${paramIndex++}`);
      }

      const query = `INSERT INTO inbox (${fields.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`;
      const result = await this.db.query(query, values);
      if (data.to_user_id && data.message) {
        this.dispatchPush({
          toUserId: data.to_user_id,
          type: data.type,
          title: data.title || data.content_name,
          message: data.message,
          messageFa: data.message_fa,
          ...(data.locale === 'fa' || data.locale === 'en' ? { locale: data.locale } : {}),
        });
      }
      return result.rows[0];
    } catch (error) {
      console.error('[InboxService] Failed to create inbox item:', error);
      throw error;
    }
  }

  async updateInboxItem(userId: string, inboxId: string, data: UpdateInboxItemData): Promise<any | null> {
    try {
      const allowedFields = ['message', 'message_fa', 'meta', 'role'];
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      for (const field of allowedFields) {
        const value = (data as any)[field];
        if (value !== undefined) {
          updates.push(`${field} = $${paramIndex++}`);
          values.push(field === 'meta' ? JSON.stringify(value) : value);
        }
      }

      if (updates.length === 0) {
        return await this.getInboxItem(userId, inboxId);
      }

      updates.push(`updated_at = $${paramIndex++}`);
      values.push(new Date().toISOString());

      values.push(inboxId, userId);
      const query = `UPDATE inbox SET ${updates.join(', ')} WHERE id = $${paramIndex++} AND to_user_id = $${paramIndex} RETURNING *`;
      const result = await this.db.query(query, values);
      return result.rows[0] || null;
    } catch (error) {
      console.error('[InboxService] Failed to update inbox item:', error);
      throw error;
    }
  }

  async deleteInboxItem(userId: string, inboxId: string): Promise<boolean> {
    try {
      const result = await this.db.query(
        'DELETE FROM inbox WHERE id = $1 AND to_user_id = $2',
        [inboxId, userId]
      );
      return (result.rowCount || 0) > 0;
    } catch (error) {
      console.error('[InboxService] Failed to delete inbox item:', error);
      throw error;
    }
  }

  async markAsRead(userId: string, inboxId: string): Promise<any | null> {
    try {
      const result = await this.db.query(
        `UPDATE inbox SET read_by = array_append(COALESCE(read_by, ARRAY[]::text[]), $1), unread = false, updated_at = NOW() WHERE id = $2 AND to_user_id = $3 RETURNING *`,
        [userId, inboxId, userId]
      );
      return result.rows[0] || null;
    } catch (error) {
      console.error('[InboxService] Failed to mark inbox item as read:', error);
      throw error;
    }
  }

  async markAllAsRead(userId: string): Promise<number> {
    try {
      const result = await this.db.query(
        `UPDATE inbox SET read_by = array_append(COALESCE(read_by, ARRAY[]::text[]), $1), unread = false, updated_at = NOW() WHERE to_user_id = $2 AND unread = true`,
        [userId, userId]
      );
      return result.rowCount || 0;
    } catch (error) {
      console.error('[InboxService] Failed to mark all inbox items as read:', error);
      throw error;
    }
  }

  async getUnreadCount(userId: string): Promise<number> {
    try {
      const result = await this.db.query(
        'SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1 AND unread = true',
        [userId]
      );
      return parseInt(result.rows[0].count, 10);
    } catch (error) {
      console.error('[InboxService] Failed to get unread count:', error);
      throw error;
    }
  }

  async getInboxStats(userId: string): Promise<InboxStats> {
    try {
      const totalResult = await this.db.query(
        `SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE unread = true) as unread,
          COUNT(*) FILTER (WHERE unread = false) as read
        FROM inbox WHERE to_user_id = $1`,
        [userId]
      );

      const typeResult = await this.db.query(
        'SELECT type, COUNT(*) as count FROM inbox WHERE to_user_id = $1 GROUP BY type',
        [userId]
      );

      const byType: Record<InboxType, number> = {
        activity: 0,
        project: 0,
        resource: 0,
        projectAssignment: 0,
        follow: 0,
        activityProjectLink: 0,
        role_assignment: 0,
        dm: 0,
        invitation: 0,
        notification: 0,
        request: 0,
        conversation: 0,
        teamAssignment: 0,
      };

      for (const row of typeResult.rows) {
        if (row.type in byType) {
          byType[row.type as InboxType] = parseInt(row.count, 10);
        }
      }

      return {
        total: parseInt(totalResult.rows[0].total, 10),
        unread: parseInt(totalResult.rows[0].unread, 10),
        read: parseInt(totalResult.rows[0].read, 10),
        archived: 0,
        by_type: byType,
      };
    } catch (error) {
      console.error('[InboxService] Failed to get inbox stats:', error);
      throw error;
    }
  }

  async cleanupStaleItems(userId: string, olderThanDays: number): Promise<number> {
    try {
      const result = await this.db.query(
        'DELETE FROM inbox WHERE to_user_id = $1 AND created_at < NOW() - INTERVAL \'1 day\' * $2',
        [userId, olderThanDays]
      );
      return result.rowCount || 0;
    } catch (error) {
      console.error('[InboxService] Failed to cleanup stale items:', error);
      throw error;
    }
  }

  async resolveContentName(type: string, itemId: string): Promise<string> {
    try {
      let tableName: string;
      let nameField: string = 'title';

      switch (type) {
        case 'project':
          tableName = 'projects';
          break;
        case 'activity':
          tableName = 'activities';
          break;
        case 'resource':
          tableName = 'resources';
          break;
        case 'post':
          tableName = 'posts';
          nameField = 'content';
          break;
        default:
          return 'Unknown content';
      }

      const result = await this.db.query(
        `SELECT ${nameField} FROM ${tableName} WHERE id = $1 LIMIT 1`,
        [itemId]
      );

      if (result.rows.length > 0) {
        const name = result.rows[0][nameField];
        return name && typeof name === 'string' ? name.substring(0, 50) : 'Untitled';
      }

      return 'Unknown content';
    } catch (error) {
      console.error('[InboxService] Failed to resolve content name:', error);
      return 'Unknown content';
    }
  }
}

export default new InboxService();
