import { Server as SocketIOServer, Socket } from 'socket.io';
import { createClient } from 'redis';
import { createAdapter } from '@socket.io/redis-adapter';
import jwt from 'jsonwebtoken';
import MessageServiceInstance from '../services/message.service';
import ConversationServiceInstance from '../services/conversation.service';
import { PresenceStatus, TypingIndicator } from '../types/messaging.types';

class WebSocketServer {
  private io: SocketIOServer;
  private messageService: typeof MessageServiceInstance;
  private conversationService: typeof ConversationServiceInstance;
  private redisClient!: ReturnType<typeof createClient>;
  private connectedUsers: Map<string, Socket> = new Map();

  constructor(server: any) {
    this.messageService = MessageServiceInstance;
    this.conversationService = ConversationServiceInstance;

    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.CORS_ORIGIN?.split(',').map(o => o.trim()) || '*',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
      pingTimeout: 60000,
      pingInterval: 25000,
    });

    this.setupRedis();
    this.setupMiddleware();
    this.setupEventHandlers();
  }

  private async setupRedis(): Promise<void> {
    try {
      this.redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
      this.redisClient.on('error', (err) => console.error('Redis Client Error', err));
      await this.redisClient.connect();

      const pubClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
      await pubClient.connect();

      const subClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
      await subClient.connect();

      this.io.adapter(createAdapter(pubClient, subClient));
      console.log('Redis adapter connected');
    } catch (error) {
      console.warn('Redis connection failed, continuing without adapter:', error);
    }
  }

  private setupMiddleware(): void {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
          return next(new Error('Authentication error: No token provided'));
        }

        const jwtSecret = process.env.JWT_SECRET || 'a1-platform-super-secret-jwt-key-change-in-production-2024';
        const decoded = jwt.verify(token, jwtSecret, {
          issuer: 'a1-platform',
          audience: ['a1-api', 'a1-auth']
        }) as { userId: string; sub?: string };
        const userId = decoded.userId || decoded.sub;

        if (!userId) {
          return next(new Error('Authentication error: Invalid token'));
        }

        socket.data.userId = userId;
        next();
      } catch (error) {
        next(new Error('Authentication error: Invalid token'));
      }
    });
  }

  private setupEventHandlers(): void {
    this.io.on('connection', (socket) => {
      const userId = socket.data.userId;
      console.log(`WebSocket client connected: ${userId}`);

      this.connectedUsers.set(userId, socket);
      socket.join(`user:${userId}`);

      socket.emit('connection', {
        status: 'connected',
        userId,
        timestamp: new Date(),
      });

      socket.on('join-conversation', async (conversationId: string) => {
        try {
          const isParticipant = await this.conversationService.isParticipant(conversationId, userId);
          if (!isParticipant) {
            socket.emit('error', { message: 'Not a participant of this conversation' });
            return;
          }

          socket.join(`conversation:${conversationId}`);
          socket.emit('joined-conversation', { conversationId });
        } catch (error) {
          socket.emit('error', { message: 'Failed to join conversation' });
        }
      });

      socket.on('leave-conversation', (conversationId: string) => {
        socket.leave(`conversation:${conversationId}`);
        socket.emit('left-conversation', { conversationId });
      });

      socket.on('send-message', async (data: { conversationId: string; content: string; messageType?: string; metadata?: any; replyToId?: string }) => {
        try {
          const isParticipant = await this.conversationService.isParticipant(data.conversationId, userId);
          if (!isParticipant) {
            socket.emit('error', { message: 'Not authorized to send messages to this conversation' });
            return;
          }

          const message = await this.messageService.createMessage(
            {
              conversation_id: data.conversationId,
              content: data.content,
              message_type: (data.messageType || 'text') as any,
              metadata: data.metadata || {},
              reply_to_id: data.replyToId,
            },
            userId
          );

          const room = `conversation:${data.conversationId}`;
          this.io.to(room).emit('new-message', {
            message,
            senderId: userId,
            timestamp: new Date(),
          });

          try {
            const conversation = await this.conversationService.getConversationById(data.conversationId);
            if (conversation && Array.isArray(conversation.participants)) {
              const recipientId = conversation.participants.find((p: string) => p !== userId);
              if (recipientId) {
                this.io.to(`user:${recipientId}`).emit('message-notification', {
                  conversationId: data.conversationId,
                  message,
                });
              }
            }
          } catch (notifyError) {
            console.error('Failed to send message notification:', notifyError);
          }
        } catch (error) {
          socket.emit('error', {
            message: 'Failed to send message',
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      });

      socket.on('typing-start', (data: { conversationId: string }) => {
        socket.to(`conversation:${data.conversationId}`).emit('user-typing', {
          user_id: userId,
          conversation_id: data.conversationId,
          is_typing: true,
          timestamp: new Date(),
        } as TypingIndicator & { timestamp: Date });
      });

      socket.on('typing-stop', (data: { conversationId: string }) => {
        socket.to(`conversation:${data.conversationId}`).emit('user-stopped-typing', {
          user_id: userId,
          conversation_id: data.conversationId,
          is_typing: false,
          timestamp: new Date(),
        } as TypingIndicator & { timestamp: Date });
      });

      socket.on('mark-read', async (data: { messageId: string; conversationId: string }) => {
        try {
          await this.messageService.markAsRead(data.messageId, userId);
          this.io.to(`conversation:${data.conversationId}`).emit('message-read', {
            messageId: data.messageId,
            userId,
            timestamp: new Date(),
          });
        } catch (error) {
          socket.emit('error', { message: 'Failed to mark message as read' });
        }
      });

      socket.on('mark-conversation-read', async (conversationId: string) => {
        try {
          await this.messageService.markConversationAsRead(conversationId, userId);
          this.io.to(`conversation:${conversationId}`).emit('conversation-read', {
            conversationId,
            userId,
            timestamp: new Date(),
          });
        } catch (error) {
          socket.emit('error', { message: 'Failed to mark conversation as read' });
        }
      });

      socket.on('disconnect', () => {
        console.log(`WebSocket client disconnected: ${userId}`);
        this.connectedUsers.delete(userId);

        this.io.emit('user-status', {
          user_id: userId,
          status: 'offline',
          timestamp: new Date(),
        } as PresenceStatus & { timestamp: Date });
      });

      socket.on('error', (error) => {
        console.error(`WebSocket error for user ${userId}:`, error);
      });
    });
  }

  getIO(): SocketIOServer {
    return this.io;
  }

  getConnectedUsers(): Map<string, Socket> {
    return this.connectedUsers;
  }

  async broadcastToConversation(conversationId: string, event: string, data: any, excludeUserId?: string): Promise<void> {
    const room = `conversation:${conversationId}`;
    if (excludeUserId) {
      this.io.to(room).except(excludeUserId).emit(event, data);
    } else {
      this.io.to(room).emit(event, data);
    }
  }

  async close(): Promise<void> {
    if (this.redisClient) {
      await this.redisClient.quit();
    }
    this.io.close();
  }
}

export default WebSocketServer;
