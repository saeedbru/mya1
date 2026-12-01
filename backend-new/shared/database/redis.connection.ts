import Redis from 'ioredis';

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis || redis.status === 'end') {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0'),
      retryStrategy: (times) => {
        if (times > 10) {
          return null;
        }
        return Math.min(times * 200, 2000);
      },
      enableReadyCheck: false,
    });

    redis.on('error', (err) => {
      console.error('Redis client error:', err.message);
    });

    redis.on('connect', () => {
      console.log('Redis client connected');
    });

    redis.on('reconnecting', () => {
      console.log('Redis client reconnecting...');
    });

    redis.on('end', () => {
      console.log('Redis client connection closed');
    });
  }

  return redis;
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}

export async function testRedisConnection(): Promise<boolean> {
  try {
    const client = getRedis();
    await client.ping();
    return true;
  } catch (error) {
    console.error('Redis connection test failed:', error);
    return false;
  }
}
