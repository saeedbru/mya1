import { io } from 'socket.io-client';

type MessageHandler = (message: any) => void;
type _ConnectionHandler = (data: any) => void;
type _DisconnectionHandler = (data: any) => void;
type _NotificationHandler = (data: any) => void;
type _ErrorHandler = (error: Error) => void;

class WebSocketService {
  private socket: any | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private isConnecting = false;
  private handlers: Map<string, MessageHandler[]> = new Map();
  private typingTimers: Map<string, NodeJS.Timeout> = new Map();

  connect(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.socket?.connected) {
        resolve();
        return;
      }

      if (this.isConnecting) {
        reject(new Error('Connection already in progress'));
        return;
      }

      this.isConnecting = true;
      const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3004';

      try {
        this.socket = io(wsUrl, {
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnection: false
        });

        this.socket.on('connect', () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          this.isConnecting = false;
          resolve();
        });

        this.socket.on('connection', (data: any) => {
          this.emit('connection', data);
        });

        this.socket.on('new-message', (data: any) => {
          this.emit('new-message', data);
        });

        this.socket.on('message-notification', (data: any) => {
          this.emit('message-notification', data);
        });

        this.socket.on('inbox-notification', (data: { operation?: string; itemId?: string; type?: string }) => {
          this.emit('inbox-notification', data);
        });

        this.socket.on('network-follow-changed', (data: { action?: string; followerId?: string; followingId?: string }) => {
          this.emit('network-follow-changed', data);
        });

        this.socket.on('message-read', (data: any) => {
          this.emit('message-read', data);
        });

        this.socket.on('conversation-read', (data: any) => {
          this.emit('conversation-read', data);
        });

        this.socket.on('user-typing', (data: any) => {
          this.emit('user-typing', data);
        });

        this.socket.on('user-stopped-typing', (data: any) => {
          this.emit('user-stopped-typing', data);
        });

        this.socket.on('user-status', (data: any) => {
          this.emit('user-status', data);
        });

        this.socket.on('joined-conversation', (data: any) => {
          this.emit('joined-conversation', data);
        });

        this.socket.on('left-conversation', (data: any) => {
          this.emit('left-conversation', data);
        });

        this.socket.on('error', (error: Error) => {
          console.error('WebSocket error:', error);
          this.emit('error', error);
        });

        this.socket.on('disconnect', (reason: string) => {
          console.log('WebSocket disconnected:', reason);
          this.emit('disconnect', { reason });
          this.attemptReconnect();
        });

        this.socket.on('connect_error', (error: Error) => {
          console.error('WebSocket connection error:', error);
          this.isConnecting = false;
          reject(error);
        });
      } catch (error) {
        this.isConnecting = false;
        reject(error);
      }
    });
  }

  private attemptReconnect(): void {
    if (!this.socket) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);

    setTimeout(() => {
      const token = localStorage.getItem('access_token');
      if (token) {
        this.connect(token).catch(() => {});
      }
    }, delay);
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.isConnecting = false;
    this.reconnectAttempts = 0;
  }

  joinConversation(conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('join-conversation', conversationId);
    }
  }

  leaveConversation(conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('leave-conversation', conversationId);
    }
  }

  sendMessage(data: { conversationId: string; content: string; messageType?: string; metadata?: any; replyToId?: string }): void {
    if (this.socket?.connected) {
      this.socket.emit('send-message', data);
    }
  }

  startTyping(conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('typing-start', { conversationId });
    }
  }

  stopTyping(conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('typing-stop', { conversationId });
    }
  }

  markAsRead(messageId: string, conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('mark-read', { messageId, conversationId });
    }
  }

  markConversationAsRead(conversationId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('mark-conversation-read', conversationId);
    }
  }

  on(event: string, handler: MessageHandler): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);
  }

  off(event: string, handler: MessageHandler): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  private emit(event: string, data: any): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.forEach(handler => handler(data));
    }
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getSocket(): any {
    return this.socket;
  }
}

export const websocketService = new WebSocketService();
export default websocketService;
