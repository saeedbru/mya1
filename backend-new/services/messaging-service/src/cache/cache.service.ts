import { createClient } from 'redis';

class CacheService {
  private redisClient: ReturnType<typeof createClient> | null = null;
  private isConnected: boolean = false;

  async connect(): Promise<void> {
    if (this.isConnected) return;

    try {
      this.redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
      this.redisClient.on('error', (err) => console.error('Redis Cache Error:', err));
      await this.redisClient.connect();
      this.isConnected = true;
      console.log('Cache service connected to Redis');
    } catch (error) {
      console.warn('Cache service Redis connection failed:', error);
      this.isConnected = false;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isConnected || !this.redisClient) return null;

    try {
      const value = await this.redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    if (!this.isConnected || !this.redisClient) return;

    try {
      await this.redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.isConnected || !this.redisClient) return;

    try {
      await this.redisClient.del(key);
    } catch {
      // ignore
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    if (!this.isConnected || !this.redisClient) return;

    try {
      const keys = await this.redisClient.keys(pattern);
      if (keys.length > 0) {
        await this.redisClient.del(keys);
      }
    } catch {
      // ignore
    }
  }

  generateKey(prefix: string, ...parts: (string | number)[]): string {
    return `${prefix}:${parts.join(':')}`;
  }

  async getUserConversationsKey(userId: string): Promise<string> {
    return this.generateKey('conversations', userId);
  }

  async getConversationMessagesKey(conversationId: string): Promise<string> {
    return this.generateKey('messages', conversationId);
  }

  async getUnreadCountKey(conversationId: string, userId: string): Promise<string> {
    return this.generateKey('unread', conversationId, userId);
  }

  async disconnect(): Promise<void> {
    if (this.redisClient && this.isConnected) {
      await this.redisClient.quit();
      this.isConnected = false;
    }
  }
}

export default new CacheService();
