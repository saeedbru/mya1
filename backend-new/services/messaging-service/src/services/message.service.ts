import { Pool } from 'pg';
import {
  Message,
  CreateMessageData,
  UpdateMessageData,
} from '../types/messaging.types';

class MessageService {
  private db: Pool;

  constructor() {
    this.db = this.getDatabase();
  }

  private getDatabase(): Pool {
    return new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    });
  }

  async createMessage(data: CreateMessageData, senderId: string): Promise<Message> {
    const {
      conversation_id,
      content,
      message_type = 'text',
      metadata = {},
      reply_to_id,
      attachments = [],
    } = data;

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      const messageResult = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, content, message_type, metadata, reply_to_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
         RETURNING *`,
        [conversation_id, senderId, content, message_type, JSON.stringify(metadata), reply_to_id || null]
      );

      const message = messageResult.rows[0];

      if (attachments.length > 0) {
        for (const attachment of attachments) {
          await client.query(
            `INSERT INTO message_attachments (message_id, filename, url, file_type, file_size, mime_type, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
            [
              message.id,
              attachment.filename,
              attachment.url,
              attachment.file_type || null,
              attachment.file_size || null,
              attachment.mime_type || null,
            ]
          );
        }
      }

      await client.query(
        `UPDATE conversations 
         SET last_message_at = NOW(), 
             last_message_preview = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [content.substring(0, 100), conversation_id]
      );

      await client.query('COMMIT');
      const messageWithAttachments = await this.getMessageById(message.id);
      return messageWithAttachments || message;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Failed to create message: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      client.release();
    }
  }

  async getMessageById(messageId: string): Promise<Message | null> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       WHERE m.id = $1 AND m.deleted_at IS NULL
       GROUP BY m.id`,
      [messageId]
    );
    return result.rows[0] || null;
  }

  async getMessagesByConversation(
    conversationId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       WHERE m.conversation_id = $1 AND m.deleted_at IS NULL
       GROUP BY m.id
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [conversationId, Math.min(limit, 100), offset]
    );
    return result.rows.reverse();
  }

  async updateMessage(messageId: string, data: UpdateMessageData): Promise<Message | null> {
    const { content, metadata } = data;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (content !== undefined) {
      updates.push(`content = $${paramIndex++}`);
      values.push(content);
      updates.push(`edited_at = NOW()`);
    }

    if (metadata !== undefined) {
      updates.push(`metadata = $${paramIndex++}`);
      values.push(JSON.stringify(metadata));
    }

    updates.push(`updated_at = NOW()`);
    values.push(messageId);

    const result = await this.db.query(
      `UPDATE messages SET ${updates.join(', ')} WHERE id = $${paramIndex} AND deleted_at IS NULL RETURNING *`,
      values
    );

    return result.rows[0] || null;
  }

  async deleteMessage(messageId: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE messages SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [messageId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async hardDeleteMessage(messageId: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM messages WHERE id = $1', [messageId]);
    return (result.rowCount ?? 0) > 0;
  }

  async markAsRead(messageId: string, userId: string): Promise<void> {
    await this.db.query(
      `INSERT INTO message_read_receipts (message_id, user_id, read_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = NOW()`,
      [messageId, userId]
    );

    await this.db.query(
      `UPDATE messages 
       SET read_by = array_append(COALESCE(read_by, ARRAY[]::TEXT[]), $1::TEXT)
       WHERE id = $2 AND NOT ($1::TEXT = ANY(COALESCE(read_by, ARRAY[]::TEXT[])))`,
      [userId, messageId]
    );
  }

  async markConversationAsRead(conversationId: string, userId: string): Promise<void> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, role, last_read_at)
         VALUES ($1, $2, 'member', NOW())
         ON CONFLICT (conversation_id, user_id) DO UPDATE SET last_read_at = NOW()`,
        [conversationId, userId]
      );

      await client.query(
        `INSERT INTO message_read_receipts (message_id, user_id, read_at)
         SELECT m.id, $2, NOW()
         FROM messages m
         WHERE m.conversation_id = $1 AND m.sender_id != $2 AND m.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM message_read_receipts mrr 
             WHERE mrr.message_id = m.id AND mrr.user_id = $2
           )
         ON CONFLICT (message_id, user_id) DO NOTHING`,
        [conversationId, userId]
      );

      await client.query(
        `UPDATE messages 
         SET read_by = array_append(COALESCE(read_by, ARRAY[]::TEXT[]), $2::TEXT)
         WHERE conversation_id = $1 AND sender_id != $2 AND deleted_at IS NULL
           AND NOT ($2::TEXT = ANY(COALESCE(read_by, ARRAY[]::TEXT[])))`,
        [conversationId, userId]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getUnreadCount(conversationId: string, userId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT COUNT(*) as count 
       FROM messages 
       WHERE conversation_id = $1 
         AND sender_id != $2
         AND deleted_at IS NULL
         AND NOT ($2::TEXT = ANY(COALESCE(read_by, ARRAY[]::TEXT[])))`,
      [conversationId, userId]
    );
    return parseInt(result.rows[0].count);
  }

  async searchMessages(conversationId: string, query: string, limit: number = 20): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       WHERE m.conversation_id = $1 
         AND m.deleted_at IS NULL
         AND to_tsvector('english', m.content) @@ plainto_tsquery('english', $2)
       GROUP BY m.id
       ORDER BY m.created_at DESC
       LIMIT $3`,
      [conversationId, query, Math.min(limit, 100)]
    );
    return result.rows.reverse();
  }

  async getMessageHistory(userId: string, limit: number = 50, offset: number = 0): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments,
              c.type as conversation_type,
              c.name as conversation_name
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       JOIN conversations c ON m.conversation_id = c.id
       WHERE (m.sender_id = $1 OR $1 = ANY(c.participants))
         AND m.deleted_at IS NULL
       GROUP BY m.id, c.type, c.name
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, Math.min(limit, 100), offset]
    );
    return result.rows.reverse();
  }

  async getMessagesBySender(senderId: string, limit: number = 50, offset: number = 0): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       WHERE m.sender_id = $1 AND m.deleted_at IS NULL
       GROUP BY m.id
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [senderId, Math.min(limit, 100), offset]
    );
    return result.rows.reverse();
  }
}

export { MessageService };
export default new MessageService();
