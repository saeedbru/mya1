import { Queue, Worker, type Job } from 'bullmq';
import Redis from 'ioredis';

export const SMS_RETRY_QUEUE = 'a1-sms-retry';
export const PUSH_RETRY_QUEUE = 'a1-push-retry';

export interface SmsRetryJobData {
  to: string;
  text: string;
  templateKey?: string;
  locale?: string;
  source?: 'auth' | 'core-api' | 'shared';
}

export interface PushRetryJobData {
  userId: string;
  payload: {
    title: string;
    body: string;
    url?: string;
    icon?: string;
  };
}

export type SmsRetryHandler = (data: SmsRetryJobData) => Promise<void>;
export type PushRetryHandler = (data: PushRetryJobData) => Promise<void>;

const RETRY_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 5000;

function isQueueEnabled(): boolean {
  return Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);
}

function createRedisConnection(): Redis {
  const common: Record<string, unknown> = {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (times: number) => {
      if (times > 10) return null;
      return Math.min(times * 200, 2000);
    },
  };
  if (process.env.REDIS_URL) {
    return new Redis(process.env.REDIS_URL, common as any);
  }
  return new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    ...(common as any),
  });
}

let smsQueue: Queue<SmsRetryJobData> | null = null;
let pushQueue: Queue<PushRetryJobData> | null = null;
const workers: Worker[] = [];

function getSmsQueue(): Queue<SmsRetryJobData> {
  if (!smsQueue) {
    smsQueue = new Queue<SmsRetryJobData>(SMS_RETRY_QUEUE, { connection: createRedisConnection() });
  }
  return smsQueue;
}

function getPushQueue(): Queue<PushRetryJobData> {
  if (!pushQueue) {
    pushQueue = new Queue<PushRetryJobData>(PUSH_RETRY_QUEUE, { connection: createRedisConnection() });
  }
  return pushQueue;
}

function retryJobOptions(): Record<string, unknown> {
  return {
    attempts: RETRY_ATTEMPTS,
    backoff: { type: 'exponential', delay: RETRY_BACKOFF_MS },
    removeOnComplete: 100,
    removeOnFail: 500,
  };
}

export async function enqueueSmsRetry(data: SmsRetryJobData): Promise<boolean> {
  if (!isQueueEnabled() || !data.to || !data.text) return false;
  try {
    await getSmsQueue().add('send-sms', data, retryJobOptions());
    return true;
  } catch (error) {
    console.error('[NotificationQueue] Failed to enqueue SMS retry:', (error as any)?.message || error);
    return false;
  }
}

export async function enqueuePushRetry(data: PushRetryJobData): Promise<boolean> {
  if (!isQueueEnabled() || !data.userId || !data.payload) return false;
  try {
    await getPushQueue().add('send-push', data, retryJobOptions());
    return true;
  } catch (error) {
    console.error('[NotificationQueue] Failed to enqueue push retry:', (error as any)?.message || error);
    return false;
  }
}

export function startSmsRetryWorker(handler: SmsRetryHandler): Worker | null {
  if (!isQueueEnabled()) {
    console.log('[NotificationQueue] Redis not configured; SMS retry worker disabled');
    return null;
  }
  const worker = new Worker<SmsRetryJobData>(
    SMS_RETRY_QUEUE,
    async (job: Job<SmsRetryJobData>) => {
      await handler(job.data);
    },
    { connection: createRedisConnection(), concurrency: 5 }
  );
  worker.on('failed', (job, error) => {
    console.error(`[NotificationQueue] SMS retry job ${job?.id} failed:`, error?.message || error);
  });
  workers.push(worker);
  return worker;
}

export function startPushRetryWorker(handler: PushRetryHandler): Worker | null {
  if (!isQueueEnabled()) {
    console.log('[NotificationQueue] Redis not configured; push retry worker disabled');
    return null;
  }
  const worker = new Worker<PushRetryJobData>(
    PUSH_RETRY_QUEUE,
    async (job: Job<PushRetryJobData>) => {
      await handler(job.data);
    },
    { connection: createRedisConnection(), concurrency: 5 }
  );
  worker.on('failed', (job, error) => {
    console.error(`[NotificationQueue] Push retry job ${job?.id} failed:`, error?.message || error);
  });
  workers.push(worker);
  return worker;
}

export async function closeNotificationQueues(): Promise<void> {
  await Promise.allSettled(workers.map((worker) => worker.close()));
  workers.length = 0;
  if (smsQueue) {
    await smsQueue.close().catch(() => undefined);
    smsQueue = null;
  }
  if (pushQueue) {
    await pushQueue.close().catch(() => undefined);
    pushQueue = null;
  }
}
