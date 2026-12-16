import { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import messageService from '../services/message.service';
import conversationService from '../services/conversation.service';
import messageSearchService from '../services/message-search.service';
import { CreateMessageData, CreateConversationData, MessageSearchFilters } from '../types/messaging.types';
import {
  createMessageSchema,
  updateMessageSchema,
  createConversationSchema,
  updateConversationSchema,
  searchMessagesSchema,
  addParticipantSchema,
  sanitizeContent,
  validateAttachment,
} from '../validators/messaging.validator';
import { getRequestLocale } from '@shared/middleware/locale.middleware';

class MessagingController {
  async createConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = createConversationSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const data: CreateConversationData = value;
      const conversation = await conversationService.createConversation(data, userId);
      res.status(201).json(conversation);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Invalid conversation type')) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.message });
        return;
      }
      next(error);
    }
  }

  async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const { conversations, totalUnreadCount, totalCount } = await conversationService.getConversationsByUserId(userId, limit, offset);
      res.json({ conversations, totalUnreadCount, hasMore: offset + conversations.length < totalCount });
    } catch (error) {
      next(error);
    }
  }

  async getConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const conversation = await conversationService.getConversationById(id);

      if (!conversation) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json(conversation);
    } catch (error) {
      next(error);
    }
  }

  async updateConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { error, value } = updateConversationSchema.validate(req.body);

      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const conversation = await conversationService.updateConversation(id, value);

      if (!conversation) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json(conversation);
    } catch (error) {
      if (error instanceof Error && (error.message.includes('participants') || error.message.includes('Invalid'))) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.message });
        return;
      }
      next(error);
    }
  }

  async addParticipant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { error, value } = addParticipantSchema.validate(req.body);

      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const addedByUserId = (req as any).user?.userId;
      const locale = getRequestLocale(req);

      const conversation = await conversationService.addParticipant(id, value.userId, value.role, addedByUserId, locale);

      if (!conversation) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json(conversation);
    } catch (error) {
      next(error);
    }
  }

  async removeParticipant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      const conversation = await conversationService.removeParticipant(id, userId);

      if (!conversation) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json(conversation);
    } catch (error) {
      next(error);
    }
  }

  async deleteConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const deleted = await conversationService.deleteConversation(id);

      if (!deleted) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json({ message: 'Conversation deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getConversationWithParticipants(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await conversationService.getConversationWithParticipants(id);

      if (!result) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Conversation not found' });
        return;
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async searchConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { q } = req.query;
      if (!q || typeof q !== 'string') {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'Query parameter q is required' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const { conversations, totalCount, hasMore } = await conversationService.searchConversations(userId, q, limit, offset);
      res.json({ conversations, totalCount, hasMore });
    } catch (error) {
      next(error);
    }
  }

  async createMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = createMessageSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const data: CreateMessageData = value;

      for (const attachment of data.attachments || []) {
        const attachmentValidation = validateAttachment(attachment);
        if (!attachmentValidation.isValid) {
          res.status(400).json({ error: 'VALIDATION_ERROR', message: attachmentValidation.error });
          return;
        }
      }

      data.content = sanitizeContent(data.content);

      const message = await messageService.createMessage(data, userId);
      res.status(201).json(message);
    } catch (error) {
      next(error);
    }
  }

  async getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { conversationId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      const messages = await messageService.getMessagesByConversation(conversationId, limit, offset);
      res.json(messages);
    } catch (error) {
      next(error);
    }
  }

  async getMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const message = await messageService.getMessageById(id);

      if (!message) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      res.json(message);
    } catch (error) {
      next(error);
    }
  }

  async updateMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = updateMessageSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const existingMessage = await messageService.getMessageById(id);
      if (!existingMessage) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      if (existingMessage.sender_id !== userId) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Not authorized to edit this message' });
        return;
      }

      if (value.content) {
        value.content = sanitizeContent(value.content);
      }

      const message = await messageService.updateMessage(id, value);

      if (!message) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      res.json(message);
    } catch (error) {
      next(error);
    }
  }

  async deleteMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const userId = (req as any).user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const existingMessage = await messageService.getMessageById(id);
      if (!existingMessage) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      if (existingMessage.sender_id !== userId) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Not authorized to delete this message' });
        return;
      }

      const deleted = await messageService.deleteMessage(id);

      if (!deleted) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      res.json({ message: 'Message deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { id } = req.params;
      await messageService.markAsRead(id, userId);
      res.json({ message: 'Message marked as read' });
    } catch (error) {
      next(error);
    }
  }

  async markConversationAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { conversationId } = req.params;
      await messageService.markConversationAsRead(conversationId, userId);
      res.json({ message: 'Conversation marked as read' });
    } catch (error) {
      next(error);
    }
  }

  async getUnreadCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { conversationId } = req.params;
      const count = await messageService.getUnreadCount(conversationId, userId);
      res.json({ count });
    } catch (error) {
      next(error);
    }
  }

  async getMessageHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const messages = await messageService.getMessageHistory(userId, limit, offset);
      res.json(messages);
    } catch (error) {
      next(error);
    }
  }

  async searchMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { error, value } = searchMessagesSchema.validate(req.query);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const filters: MessageSearchFilters = value;
      const results = await messageSearchService.searchMessages(userId, filters);
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async getOrCreateDirectConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentUserId = (req as any).user?.userId;
      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { userId: otherUserId } = req.body;
      if (!otherUserId) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'userId is required' });
        return;
      }

      if (currentUserId === otherUserId) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'Cannot create conversation with yourself' });
        return;
      }

      const participants = [currentUserId, otherUserId].sort();
      let conversation = await conversationService.getDirectConversation(participants);
      if (!conversation) {
        conversation = await conversationService.createConversation(
          { type: 'direct', participants },
          currentUserId
        );
      }
      res.json(conversation);
    } catch (error) {
      next(error);
    }
  }

  async uploadAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User not authenticated' });
        return;
      }

      const { id } = req.params;
      const message = await messageService.getMessageById(id);
      if (!message) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Message not found' });
        return;
      }

      if (message.sender_id !== userId) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Not authorized to upload attachment to this message' });
        return;
      }

      const { error, value } = createMessageSchema.validate(req.body);
      if (error) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: error.details[0].message });
        return;
      }

      const attachments = value.attachments || [];
      if (attachments.length === 0) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'At least one attachment is required' });
        return;
      }

      for (const attachment of attachments) {
        const attachmentValidation = validateAttachment(attachment);
        if (!attachmentValidation.isValid) {
          res.status(400).json({ error: 'VALIDATION_ERROR', message: attachmentValidation.error });
          return;
        }
      }

      const db = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      });

      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const createdAttachments: any[] = [];
        for (const attachment of attachments) {
          const result = await client.query(
            `INSERT INTO message_attachments (message_id, filename, url, file_type, file_size, mime_type, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, NOW())
             RETURNING *`,
            [id, attachment.filename, attachment.url, attachment.file_type || null, attachment.file_size || null, attachment.mime_type || null]
          );
          createdAttachments.push(result.rows[0]);
        }
        await client.query('COMMIT');
        res.status(201).json(createdAttachments);
      } catch (error) {
        await client.query('ROLLBACK');
        next(error);
      } finally {
        client.release();
      }
    } catch (error) {
      next(error);
    }
  }
}

export default new MessagingController();
