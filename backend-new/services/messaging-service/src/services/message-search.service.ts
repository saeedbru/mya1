import { Pool } from 'pg';
import { Message, MessageSearchFilters, SearchResult, Conversation } from '../types/messaging.types';

class MessageSearchService {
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

  async searchMessages(
    userId: string,
    filters: MessageSearchFilters
  ): Promise<SearchResult[]> {
    const { query, conversation_id, message_type, sender_id, start_date, end_date, limit = 20, offset = 0 } = filters;

    let sql = `
      SELECT 
        m.*,
        c.type as conversation_type,
        c.name as conversation_name,
        COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments,
        ts_rank(to_tsvector('english', m.content), plainto_tsquery('english', $1)) as rank
      FROM messages m
      JOIN conversations c ON m.conversation_id = c.id
      LEFT JOIN message_attachments ma ON m.id = ma.message_id
      WHERE to_tsvector('english', m.content) @@ plainto_tsquery('english', $1)
        AND m.deleted_at IS NULL
        AND ($1 = ANY(c.participants) OR m.sender_id = $2)
    `;

    const params: any[] = [query, userId];
    let paramIndex = 3;

    if (conversation_id) {
      sql += ` AND m.conversation_id = $${paramIndex++}`;
      params.push(conversation_id);
    }

    if (message_type) {
      sql += ` AND m.message_type = $${paramIndex++}`;
      params.push(message_type);
    }

    if (sender_id) {
      sql += ` AND m.sender_id = $${paramIndex++}`;
      params.push(sender_id);
    }

    if (start_date) {
      sql += ` AND m.created_at >= $${paramIndex++}`;
      params.push(start_date);
    }

    if (end_date) {
      sql += ` AND m.created_at <= $${paramIndex++}`;
      params.push(end_date);
    }

    sql += `
      GROUP BY m.id, c.type, c.name
      ORDER BY rank DESC, m.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(Math.min(limit, 100), offset);

    const result = await this.db.query(sql, params);

    return result.rows.map((row) => ({
      message: this.mapRowToMessage(row),
      conversation: {
        id: row.conversation_id,
        type: row.conversation_type,
        name: row.conversation_name,
        participants: [],
        created_by: '',
        created_at: new Date(),
        updated_at: new Date(),
      } as Conversation,
      highlight: this.highlightMatch(row.content, query),
    }));
  }

  async searchInConversation(
    conversationId: string,
    query: string,
    limit: number = 20
  ): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments,
              ts_rank(to_tsvector('english', m.content), plainto_tsquery('english', $1)) as rank
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       WHERE m.conversation_id = $1 
         AND m.deleted_at IS NULL
         AND to_tsvector('english', m.content) @@ plainto_tsquery('english', $2)
       GROUP BY m.id
       ORDER BY rank DESC, m.created_at DESC
       LIMIT $3`,
      [conversationId, query, Math.min(limit, 100)]
    );

    return result.rows.reverse();
  }

  async getMessageHistoryForUser(userId: string, limit: number = 50, offset: number = 0): Promise<Message[]> {
    const result = await this.db.query(
      `SELECT m.*, 
              COALESCE(json_agg(DISTINCT ma.*) FILTER (WHERE ma.id IS NOT NULL), '[]'::json) as attachments
       FROM messages m
       LEFT JOIN message_attachments ma ON m.id = ma.message_id
       JOIN conversations c ON m.conversation_id = c.id
       WHERE (m.sender_id = $1 OR $1 = ANY(c.participants))
         AND m.deleted_at IS NULL
       GROUP BY m.id
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, Math.min(limit, 100), offset]
    );
    return result.rows.reverse();
  }

  private mapRowToMessage(row: any): Message {
    return {
      id: row.id,
      conversation_id: row.conversation_id,
      sender_id: row.sender_id,
      content: row.content,
      message_type: row.message_type,
      metadata: row.metadata || {},
      read_by: row.read_by || [],
      reply_to_id: row.reply_to_id,
      edited_at: row.edited_at,
      deleted_at: row.deleted_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      attachments: row.attachments || [],
    };
  }

  private highlightMatch(content: string, query: string): string {
    const terms = query.split(' ').filter(term => term.length > 2);
    let highlighted = content;

    for (const term of terms) {
      const regex = new RegExp(`(${this.escapeRegExp(term)})`, 'gi');
      highlighted = highlighted.replace(regex, '<mark>$1</mark>');
    }

    return highlighted;
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

export default new MessageSearchService();
