import { Pool } from 'pg';
import {
  Conversation,
  CreateConversationData,
  UpdateConversationData,
  ConversationWithUnread,
  ConversationParticipant,
  ParticipantRole,
} from '../types/messaging.types';
import inboxService from '@shared/services/inbox.service';
import { i18nService, Locale } from '@shared/i18n/i18n.service';

class ConversationService {
  private db: Pool;

  constructor() {
    this.db = this.getDatabase();
  }

  private getDatabase(): Pool {
    return new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    });
  }

  async createConversation(data: CreateConversationData, createdBy: string): Promise<Conversation> {
    const { type, name, avatar_url, settings = {} } = data;
    let participants = [...data.participants];

    if (!['direct', 'group', 'channel'].includes(type)) {
      throw new Error('Invalid conversation type. Must be direct, group, or channel');
    }

    if (type === 'direct' && (participants.length !== 2 || !participants.includes(createdBy))) {
      throw new Error('Direct conversations must have exactly 2 participants');
    }

    if (type === 'direct') {
      participants = [...new Set(participants)].sort();
      if (participants.length !== 2) {
        throw new Error('Direct conversations must have exactly 2 participants');
      }
    }

    if (participants.length > 50) {
      throw new Error('Conversation cannot have more than 50 participants');
    }

    if (!participants.includes(createdBy)) {
      participants.push(createdBy);
    }

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      if (type === 'direct') {
        // Serialize creation for this user pair so simultaneous requests reuse one thread.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
          participants
        );
        const existing = await client.query(
          `SELECT * FROM conversations
           WHERE type = 'direct'
             AND $1::TEXT[] <@ participants
             AND array_length(participants, 1) = 2
             AND deleted_at IS NULL
           LIMIT 1`,
          [participants]
        );
        if (existing.rows[0]) {
          await client.query('COMMIT');
          return existing.rows[0];
        }
      }

      const result = await client.query(
        `INSERT INTO conversations (type, name, avatar_url, participants, created_by, settings, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
         RETURNING *`,
        [type, name, avatar_url, participants, createdBy, JSON.stringify(settings)]
      );

      const conversation = result.rows[0];

      for (const userId of participants) {
        const role: ParticipantRole = userId === createdBy ? 'admin' : 'member';
        await client.query(
          `INSERT INTO conversation_participants (conversation_id, user_id, role, joined_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (conversation_id, user_id) DO NOTHING`,
          [conversation.id, userId, role]
        );
      }

      await client.query('COMMIT');
      return conversation;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Failed to create conversation: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      client.release();
    }
  }

  async getConversationById(conversationId: string): Promise<Conversation | null> {
    const result = await this.db.query(
      'SELECT * FROM conversations WHERE id = $1 AND deleted_at IS NULL',
      [conversationId]
    );
    return result.rows[0] || null;
  }

  async getConversationsByUserId(
    userId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<{ conversations: ConversationWithUnread[]; totalUnreadCount: number; totalCount: number }> {
    const result = await this.db.query(
      `SELECT c.*, 
              (SELECT COUNT(*) FROM messages m 
               WHERE m.conversation_id = c.id 
               AND m.sender_id != $1
               AND m.deleted_at IS NULL
               AND NOT ($1::TEXT = ANY(COALESCE(m.read_by, '{}')))) as unread_count
        FROM conversations c
        WHERE $1::TEXT = ANY(c.participants) AND c.deleted_at IS NULL
        ORDER BY c.last_message_at DESC NULLS LAST`,
      [userId]
    );

    // Dedupe direct conversations per participant pair (newest first)
    const newestFirst = [...result.rows].sort((a, b) => {
      const aTime = new Date(a.last_message_at || a.updated_at || '').getTime() || 0;
      const bTime = new Date(b.last_message_at || b.updated_at || '').getTime() || 0;
      return bTime - aTime;
    });
    const seenPairs = new Set<string>();
    const deduped = newestFirst.filter((c) => {
      if (c.type !== 'direct' || !c.participants?.length) return true;
      const pairKey = [...c.participants].sort().join(':');
      if (seenPairs.has(pairKey)) return false;
      seenPairs.add(pairKey);
      return true;
    });

    const totalUnreadCount = deduped.reduce((sum, c) => sum + (Number(c.unread_count) || 0), 0);
    const pageSize = Math.min(limit, 100);
    const page = deduped.slice(offset, offset + pageSize);

    return {
      conversations: page,
      totalUnreadCount,
      totalCount: deduped.length,
    };
  }

  async getDirectConversation(userIds: string[]): Promise<Conversation | null> {
    if (userIds.length !== 2) {
      throw new Error('Direct conversation requires exactly 2 user IDs');
    }

    const sortedIds = [...userIds].sort();
    const result = await this.db.query(
      `SELECT * FROM conversations 
       WHERE type = 'direct' 
       AND $1 <@ participants
       AND array_length(participants, 1) = 2
       AND deleted_at IS NULL
       ORDER BY COALESCE(last_message_at, updated_at, created_at) DESC
       LIMIT 1`,
      [sortedIds]
    );
    return result.rows[0] || null;
  }

  async updateConversation(conversationId: string, data: UpdateConversationData): Promise<Conversation | null> {
    const { name, avatar_url, participants, settings, metadata } = data;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }

    if (avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(avatar_url);
    }

    if (participants !== undefined) {
      if (participants.length > 50) {
        throw new Error('Conversation cannot have more than 50 participants');
      }
      updates.push(`participants = $${paramIndex++}`);
      values.push(participants);
    }

    if (settings !== undefined) {
      updates.push(`settings = $${paramIndex++}`);
      values.push(JSON.stringify(settings));
    }

    if (metadata !== undefined) {
      updates.push(`metadata = $${paramIndex++}`);
      values.push(JSON.stringify(metadata));
    }

    updates.push(`updated_at = NOW()`);
    values.push(conversationId);

    const result = await this.db.query(
      `UPDATE conversations SET ${updates.join(', ')} WHERE id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    return result.rows[0] || null;
  }

  async addParticipant(conversationId: string, userId: string, role: ParticipantRole = 'member', addedByUserId?: string, locale: Locale = 'en'): Promise<Conversation | null> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      const conversationResult = await client.query(
        'SELECT * FROM conversations WHERE id = $1 AND deleted_at IS NULL',
        [conversationId]
      );

      if (conversationResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const conversation = conversationResult.rows[0];
      const currentParticipants = conversation.participants || [];

      if (currentParticipants.includes(userId)) {
        await client.query('ROLLBACK');
        return conversation;
      }

      if (currentParticipants.length >= 50) {
        throw new Error('Conversation has reached maximum participants');
      }

      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, role, joined_at)
         VALUES ($1, $2, $3, NOW())
         ON CONFLICT (conversation_id, user_id) DO NOTHING`,
        [conversationId, userId, role]
      );

      const updatedParticipants = [...currentParticipants, userId];
      const result = await client.query(
        `UPDATE conversations 
         SET participants = $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL
         RETURNING *`,
        [updatedParticipants, conversationId]
      );

      if (addedByUserId && addedByUserId !== userId) {
        const conversationTitle = conversation.name || i18nService.t('untitled', locale);
        await inboxService.createConversationAssignmentNotification(
          conversationId,
          conversationTitle,
          userId,
          addedByUserId,
          locale
        );
      }

      await client.query('COMMIT');
      return result.rows[0] || null;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async removeParticipant(conversationId: string, userId: string): Promise<Conversation | null> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      const conversationResult = await client.query(
        'SELECT * FROM conversations WHERE id = $1 AND deleted_at IS NULL',
        [conversationId]
      );

      if (conversationResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      const conversation = conversationResult.rows[0];
      const updatedParticipants = (conversation.participants || []).filter((id: string) => id !== userId);

      await client.query(
        'DELETE FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
        [conversationId, userId]
      );

      const result = await client.query(
        `UPDATE conversations 
         SET participants = $1, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL
         RETURNING *`,
        [updatedParticipants, conversationId]
      );

      await client.query('COMMIT');
      return result.rows[0] || null;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteConversation(conversationId: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE conversations SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [conversationId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async updateConversationSettings(conversationId: string, settings: Record<string, any>): Promise<Conversation | null> {
    const result = await this.db.query(
      `UPDATE conversations 
       SET settings = $1,
           updated_at = NOW()
       WHERE id = $2 AND deleted_at IS NULL
       RETURNING *`,
      [JSON.stringify(settings), conversationId]
    );
    return result.rows[0] || null;
  }

  async getConversationWithParticipants(conversationId: string): Promise<{ conversation: Conversation; participants: ConversationParticipant[] } | null> {
    const conversationResult = await this.db.query(
      'SELECT * FROM conversations WHERE id = $1 AND deleted_at IS NULL',
      [conversationId]
    );

    if (conversationResult.rows.length === 0) {
      return null;
    }

    const participantsResult = await this.db.query(
      'SELECT * FROM conversation_participants WHERE conversation_id = $1',
      [conversationId]
    );

    return {
      conversation: conversationResult.rows[0],
      participants: participantsResult.rows,
    };
  }

  async archiveConversation(conversationId: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE conversation_participants 
       SET last_read_at = NOW()
       WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async getArchivedConversations(userId: string): Promise<Conversation[]> {
    const result = await this.db.query(
      `SELECT DISTINCT c.*
       FROM conversations c
       JOIN conversation_participants cp ON c.id = cp.conversation_id
       WHERE cp.user_id = $1 
         AND c.deleted_at IS NULL
         AND cp.last_read_at < c.updated_at - INTERVAL '30 days'
       ORDER BY c.updated_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async searchConversations(
    userId: string,
    query: string,
    limit: number = 20,
    offset: number = 0
  ): Promise<{ conversations: Conversation[]; totalCount: number; hasMore: boolean }> {
    const countResult = await this.db.query(
      `SELECT COUNT(*) as count FROM conversations c
       WHERE $1 = ANY(c.participants)
         AND c.deleted_at IS NULL
         AND (c.name ILIKE $2 OR c.id = $3)`,
      [userId, `%${query}%`, query]
    );
    const totalCount = parseInt(countResult.rows[0].count, 10);

    const pageSize = Math.min(limit, 100);
    const result = await this.db.query(
      `SELECT c.*
       FROM conversations c
       WHERE $1 = ANY(c.participants)
         AND c.deleted_at IS NULL
         AND (c.name ILIKE $2 OR c.id = $3)
       ORDER BY c.last_message_at DESC NULLS LAST
       LIMIT $4 OFFSET $5`,
      [userId, `%${query}%`, query, pageSize, offset]
    );

    return {
      conversations: result.rows,
      totalCount,
      hasMore: offset + result.rows.length < totalCount,
    };
  }

  async isParticipant(conversationId: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT 1 FROM conversations 
       WHERE id = $1 AND $2 = ANY(participants) AND deleted_at IS NULL`,
      [conversationId, userId]
    );
    return result.rows.length > 0;
  }

  async getParticipantCount(conversationId: string): Promise<number> {
    const result = await this.db.query(
      'SELECT COUNT(*) as count FROM conversation_participants WHERE conversation_id = $1',
      [conversationId]
    );
    return parseInt(result.rows[0].count);
  }
}

export { ConversationService };
export default new ConversationService();
