import { getDatabase } from '@shared/database/connection';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import {
  InboxItem,
  CreateInboxItemData,
  UpdateInboxItemData,
  InboxStats,
  InboxType,
} from '../types/notifications.types';

const INBOX_TYPE_TO_PREFERENCE_MAP: Record<InboxType, { category: string; field: string }> = {
  project:          { category: 'inApp', field: 'projectUpdates' },
  projectAssignment:{ category: 'inApp', field: 'projectUpdates' },
  activity:         { category: 'inApp', field: 'activityReminders' },
  activityProjectLink:{ category: 'inApp', field: 'activityReminders' },
  follow:           { category: 'inApp', field: 'activityReminders' },
  notification:     { category: 'inApp', field: 'systemAlerts' },
  request:          { category: 'inApp', field: 'systemAlerts' },
  invitation:       { category: 'inApp', field: 'systemAlerts' },
  dm:               { category: 'inApp', field: 'systemAlerts' },
  conversation:     { category: 'inApp', field: 'systemAlerts' },
  role_assignment:  { category: 'inApp', field: 'systemAlerts' },
  resource:         { category: 'inApp', field: 'projectUpdates' },
  teamAssignment:   { category: 'inApp', field: 'activityReminders' },
};

class InboxService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  async getInbox(
    userId: string,
    limit: number = 50,
    offset: number = 0,
    status: 'all' | 'unread' | 'read' = 'all',
    search?: string
  ): Promise<InboxItem[]> {
    const values: Array<string | number> = [userId];
    const conditions = ['to_user_id = $1'];

    if (status === 'unread' || status === 'read') {
      values.push(userId);
      const userParam = values.length;
      conditions.push(
        status === 'unread'
          ? `NOT (COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$${userParam}::uuid])`
          : `COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$${userParam}::uuid]`
      );
    }

    if (search?.trim()) {
      values.push(`%${search.trim()}%`);
      const searchParam = values.length;
      conditions.push(
        `(message ILIKE $${searchParam} OR message_fa ILIKE $${searchParam} OR type ILIKE $${searchParam})`
      );
    }

    values.push(Math.min(limit, 100), offset);
    const limitParam = values.length - 1;
    const offsetParam = values.length;

    const result = await this.db.query(
      `SELECT * FROM inbox WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT $${limitParam} OFFSET $${offsetParam}`,
      values
    );
    return result.rows;
  }

  async getInboxItem(userId: string, itemId: string): Promise<InboxItem | null> {
    const result = await this.db.query(
      `SELECT * FROM inbox WHERE id = $1 AND to_user_id = $2`,
      [itemId, userId]
    );
    return result.rows[0] || null;
  }

  async getUserNotificationSettings(userId: string): Promise<{ email: Record<string, boolean>; push: Record<string, boolean>; inApp: Record<string, boolean>; sms: Record<string, boolean> } | null> {
    const result = await this.db.query(
      `SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1`,
      [userId]
    );
    if (result.rows.length === 0) return null;
    return (result.rows[0].value?.notifications || null) as { email: Record<string, boolean>; push: Record<string, boolean>; inApp: Record<string, boolean>; sms: Record<string, boolean> } | null;
  }

  isInAppNotificationEnabled(settings: { inApp: Record<string, boolean> } | null, type: InboxType): boolean {
    const defaultSettings = { inApp: { projectUpdates: true, activityReminders: true, mentions: true, comments: true, systemAlerts: true } } as { inApp: Record<string, boolean> };
    const effectiveSettings = settings || defaultSettings;
    const mapping = INBOX_TYPE_TO_PREFERENCE_MAP[type];
    if (!mapping) return true;
    return effectiveSettings.inApp[mapping.field] !== false;
  }

  isSmsNotificationEnabled(settings: { sms: Record<string, boolean> } | null, type: InboxType): boolean {
    const defaultSettings = { sms: { projectUpdates: true, activityReminders: true, mentions: false, comments: false, systemAlerts: true } } as { sms: Record<string, boolean> };
    const effectiveSettings = settings || defaultSettings;
    const mapping = INBOX_TYPE_TO_PREFERENCE_MAP[type];
    if (!mapping) return true;
    return effectiveSettings.sms[mapping.field] !== false;
  }
isEmailNotificationEnabled(settings: { email: Record<string, boolean> } | null, type: InboxType): boolean {
    const defaultSettings = { email: { projectUpdates: true, activityReminders: true, mentions: true, comments: true, systemAlerts: true } } as { email: Record<string, boolean> };
    const effectiveSettings = settings || defaultSettings;
    const mapping = INBOX_TYPE_TO_PREFERENCE_MAP[type];
    if (!mapping) return true;
    return effectiveSettings.email[mapping.field] !== false;
  }

  async createInboxItem(data: CreateInboxItemData, userId?: string): Promise<InboxItem | null> {
    const { to_user_id, type } = data;

    if (userId) {
      const settings = await this.getUserNotificationSettings(userId);
      if (!this.isInAppNotificationEnabled(settings, type)) {
        console.log(`[InboxService] In-app notification skipped for user ${userId}, type: ${type}`);
        return null;
      }
    }

    const id = uuidv4();
    const {
      role,
      item_id,
      to_email,
      from_email,
      from_user_id,
      message,
      message_fa,
      masking = 'private',
      meta = {},
      content_name,
      legal_user_name,
      roles,
      project_id,
      activity_id,
      resource_id,
      title,
      template_key,
      template_params,
      locale,
    } = data;

    const result = await this.db.query(
      `INSERT INTO inbox (id, type, role, item_id, to_email, to_user_id, from_email, from_user_id, message, message_fa, masking, meta, content_name, legal_user_name, roles, project_id, activity_id, resource_id, title, template_key, template_params, locale, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, NOW(), NOW())
       RETURNING *`,
      [id, type, role || null, item_id || null, to_email || null, to_user_id, from_email || null, from_user_id || null, message || null, message_fa || null, masking, JSON.stringify(meta), content_name || null, legal_user_name || null, roles || null, project_id || null, activity_id || null, resource_id || null, title || null, template_key || null, template_params ? JSON.stringify(template_params) : null, locale || null]
    );
    return result.rows[0];
  }

  async updateInboxItem(_userId: string, itemId: string, data: UpdateInboxItemData): Promise<InboxItem | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.message !== undefined) {
      updates.push(`message = $${paramIndex++}`);
      values.push(data.message);
    }
    if (data.message_fa !== undefined) {
      updates.push(`message_fa = $${paramIndex++}`);
      values.push(data.message_fa);
    }
    if (data.masking !== undefined) {
      updates.push(`masking = $${paramIndex++}`);
      values.push(data.masking);
    }
    if (data.meta !== undefined) {
      updates.push(`meta = $${paramIndex++}`);
      values.push(JSON.stringify(data.meta));
    }
    if (data.role !== undefined) {
      updates.push(`role = $${paramIndex++}`);
      values.push(data.role);
    }

    updates.push(`updated_at = NOW()`);
    values.push(itemId);

    const result = await this.db.query(
      `UPDATE inbox SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );
    return result.rows[0] || null;
  }

  async deleteInboxItem(userId: string, itemId: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM inbox WHERE id = $1 AND to_user_id = $2',
      [itemId, userId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async markAsRead(userId: string, itemId: string): Promise<InboxItem | null> {
    const result = await this.db.query(
      `UPDATE inbox SET read_by = array_append(COALESCE(read_by, '{}'::uuid[]), $1::uuid), updated_at = NOW() WHERE id = $2 AND to_user_id = $3 RETURNING *`,
      [userId, itemId, userId]
    );
    return result.rows[0] || null;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await this.db.query(
      `UPDATE inbox SET read_by = array_append(COALESCE(read_by, '{}'::uuid[]), $1::uuid), updated_at = NOW() WHERE to_user_id = $2 AND NOT (COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$1::uuid])`,
      [userId, userId]
    );
    return result.rowCount ?? 0;
  }

  async getUnreadCount(userId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1 AND NOT (COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$1::uuid])`,
      [userId]
    );
    return parseInt(result.rows[0].count);
  }

  async getInboxStats(userId: string): Promise<InboxStats> {
    const totalResult = await this.db.query(
      `SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1`,
      [userId]
    );
    const unreadResult = await this.db.query(
      `SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1 AND NOT (COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$1::uuid])`,
      [userId]
    );
    const readResult = await this.db.query(
      `SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1 AND COALESCE(read_by, '{}'::uuid[]) @> ARRAY[$1::uuid]`,
      [userId]
    );
    const byTypeResult = await this.db.query(
      `SELECT type, COUNT(*) as count FROM inbox WHERE to_user_id = $1 GROUP BY type`,
      [userId]
    );

    const byType: Record<string, number> = {};
    for (const row of byTypeResult.rows) {
      byType[row.type] = parseInt(row.count);
    }

    return {
      total: parseInt(totalResult.rows[0].count),
      unread: parseInt(unreadResult.rows[0].count),
      read: parseInt(readResult.rows[0].count),
      archived: 0,
      by_type: byType as Record<InboxType, number>,
    };
  }

  async cleanupStaleItems(userId: string, olderThanDays: number = 30): Promise<number> {
    const result = await this.db.query(
      `DELETE FROM inbox WHERE to_user_id = $1 AND created_at < NOW() - INTERVAL '${olderThanDays} days' AND type NOT IN ('projectAssignment', 'activityProjectLink', 'role_assignment')`,
      [userId]
    );
    return result.rowCount ?? 0;
  }
}

export { InboxService };
export default new InboxService();
