import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';

class MessagingController {
  private db = getDatabase();

  // Conversations

  async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const result = await this.db.query(
        `SELECT DISTINCT c.*, 
                (SELECT json_agg(json_build_object('userId', cp.user_id, 'role', cp.role, 'joinedAt', cp.joined_at, 'lastReadAt', cp.last_read_at))
                 FROM conversation_participants cp WHERE cp.conversation_id = c.id) as participants,
                (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) as lastMessage,
                (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) as lastMessageAt
         FROM conversations c
         INNER JOIN conversation_participants cp ON c.id = cp.conversation_id
         WHERE cp.user_id = $1 AND c.deleted_at IS NULL
         ORDER BY c.updated_at DESC`,
        [userId]
      );

      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is a participant
      const participantCheck = await this.db.query(
        'SELECT * FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
        [id, userId]
      );

      if (participantCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You are not a participant in this conversation'
        });
        return;
      }

      const result = await this.db.query(
        `SELECT c.*, 
                (SELECT json_agg(json_build_object('userId', cp.user_id, 'role', cp.role, 'joinedAt', cp.joined_at, 'lastReadAt', cp.last_read_at))
                 FROM conversation_participants cp WHERE cp.conversation_id = c.id) as participants
         FROM conversations c
         WHERE c.id = $1 AND c.deleted_at IS NULL`,
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'CONVERSATION_NOT_FOUND',
          message: 'Conversation not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async createConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { type = 'direct', participantIds } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Create conversation
      const conversationResult = await this.db.query(
        'INSERT INTO conversations (type, created_by) VALUES ($1, $2) RETURNING *',
        [type, userId]
      );

      const conversation = conversationResult.rows[0];

      // Add creator as participant
      await this.db.query(
        'INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, $3)',
        [conversation.id, userId, 'admin']
      );

      // Add other participants
      if (participantIds && Array.isArray(participantIds)) {
        for (const participantId of participantIds) {
          if (participantId !== userId) {
            await this.db.query(
              'INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, $3)',
              [conversation.id, participantId, 'member']
            );
          }
        }
      }

      res.status(201).json(conversation);
    } catch (error) {
      next(error);
    }
  }

  async deleteConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is admin
      const participantCheck = await this.db.query(
        'SELECT * FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2 AND role = $3',
        [id, userId, 'admin']
      );

      if (participantCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only admins can delete conversations'
        });
        return;
      }

      await this.db.query(
        'UPDATE conversations SET deleted_at = NOW() WHERE id = $1',
        [id]
      );

      res.json({ success: true, message: 'Conversation deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  // Messages

  async getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { conversationId } = req.params;
      const { limit = 50, offset = 0 } = req.query;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is a participant
      const participantCheck = await this.db.query(
        'SELECT * FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
        [conversationId, userId]
      );

      if (participantCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You are not a participant in this conversation'
        });
        return;
      }

      const result = await this.db.query(
        `SELECT m.*, 
                (SELECT json_agg(json_build_object('id', ma.id, 'filename', ma.filename, 'url', ma.url, 'fileType', ma.file_type, 'fileSize', ma.file_size, 'mimeType', ma.mime_type))
                 FROM message_attachments ma WHERE ma.message_id = m.id) as attachments,
                (SELECT json_agg(json_build_object('userId', mrr.user_id, 'readAt', mrr.read_at))
                 FROM message_read_receipts mrr WHERE mrr.message_id = m.id) as readBy
         FROM messages m
         WHERE m.conversation_id = $1 AND m.deleted_at IS NULL
         ORDER BY m.created_at DESC
         LIMIT $2 OFFSET $3`,
        [conversationId, parseInt(limit as string), parseInt(offset as string)]
      );

      res.json(result.rows.reverse());
    } catch (error) {
      next(error);
    }
  }

  async sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { conversationId } = req.params;
      const { content, messageType = 'text', replyToId } = req.body;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is a participant
      const participantCheck = await this.db.query(
        'SELECT * FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
        [conversationId, userId]
      );

      if (participantCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You are not a participant in this conversation'
        });
        return;
      }

      const result = await this.db.query(
        `INSERT INTO messages (conversation_id, sender_id, content, message_type, reply_to_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [conversationId, userId, content, messageType, replyToId || null]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async sendMessageWithAttachments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { conversationId } = req.params;
      const { content, messageType = 'file', replyToId, attachments } = req.body;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is a participant
      const participantCheck = await this.db.query(
        'SELECT * FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2',
        [conversationId, userId]
      );

      if (participantCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You are not a participant in this conversation'
        });
        return;
      }

      // Create message
      const messageResult = await this.db.query(
        `INSERT INTO messages (conversation_id, sender_id, content, message_type, reply_to_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [conversationId, userId, content, messageType, replyToId || null]
      );

      const message = messageResult.rows[0];

      // Add attachments
      if (attachments && Array.isArray(attachments)) {
        for (const attachment of attachments) {
          await this.db.query(
            `INSERT INTO message_attachments (message_id, filename, url, file_type, file_size, mime_type)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [message.id, attachment.filename, attachment.url, attachment.fileType, attachment.fileSize, attachment.mimeType]
          );
        }
      }

      // Fetch message with attachments
      const finalResult = await this.db.query(
        `SELECT m.*, 
                (SELECT json_agg(json_build_object('id', ma.id, 'filename', ma.filename, 'url', ma.url, 'fileType', ma.file_type, 'fileSize', ma.file_size, 'mimeType', ma.mime_type))
                 FROM message_attachments ma WHERE ma.message_id = m.id) as attachments
         FROM messages m WHERE m.id = $1`,
        [message.id]
      );

      res.status(201).json(finalResult.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async editMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { messageId } = req.params;
      const { content } = req.body;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is the sender
      const messageCheck = await this.db.query(
        'SELECT * FROM messages WHERE id = $1 AND sender_id = $2',
        [messageId, userId]
      );

      if (messageCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only edit your own messages'
        });
        return;
      }

      const result = await this.db.query(
        'UPDATE messages SET content = $1 WHERE id = $2 RETURNING *',
        [content, messageId]
      );

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { messageId } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user is the sender
      const messageCheck = await this.db.query(
        'SELECT * FROM messages WHERE id = $1 AND sender_id = $2',
        [messageId, userId]
      );

      if (messageCheck.rows.length === 0) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only delete your own messages'
        });
        return;
      }

      await this.db.query(
        'UPDATE messages SET deleted_at = NOW() WHERE id = $1',
        [messageId]
      );

      res.json({ success: true, message: 'Message deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { messageId } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Insert or update read receipt
      await this.db.query(
        `INSERT INTO message_read_receipts (message_id, user_id, read_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (message_id, user_id) 
         DO UPDATE SET read_at = NOW()`,
        [messageId, userId]
      );

      // Update participant's last_read_at
      const messageResult = await this.db.query(
        'SELECT conversation_id FROM messages WHERE id = $1',
        [messageId]
      );

      if (messageResult.rows[0]) {
        await this.db.query(
          `UPDATE conversation_participants 
           SET last_read_at = NOW() 
           WHERE conversation_id = $1 AND user_id = $2`,
          [messageResult.rows[0].conversation_id, userId]
        );
      }

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async getConversationWithUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId: targetUserId } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Find existing direct conversation between the two users
      const result = await this.db.query(
        `SELECT c.id 
         FROM conversations c
         WHERE c.type = 'direct' 
         AND c.deleted_at IS NULL
         AND EXISTS (
           SELECT 1 FROM conversation_participants cp 
           WHERE cp.conversation_id = c.id AND cp.user_id = $1
         )
         AND EXISTS (
           SELECT 1 FROM conversation_participants cp 
           WHERE cp.conversation_id = c.id AND cp.user_id = $2
         )
         LIMIT 1`,
        [userId, targetUserId]
      );

      if (result.rows.length > 0) {
        // Return existing conversation
        res.json({ conversationId: result.rows[0].id, isNew: false });
      } else {
        // Create new conversation
        const conversationResult = await this.db.query(
          'INSERT INTO conversations (type, created_by) VALUES ($1, $2) RETURNING *',
          ['direct', userId]
        );

        const conversation = conversationResult.rows[0];

        // Add both participants
        await this.db.query(
          'INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, $3)',
          [conversation.id, userId, 'admin']
        );

        await this.db.query(
          'INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, $3)',
          [conversation.id, targetUserId, 'member']
        );

        res.json({ conversationId: conversation.id, isNew: true });
      }
    } catch (error) {
      next(error);
    }
  }
}

export default new MessagingController();
