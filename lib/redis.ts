import Redis from 'ioredis';

const g = globalThis as unknown as { __redis?: Redis };

export function redis(): Redis {
  if (!g.__redis) {
    g.__redis = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      lazyConnect: false,
    });
    g.__redis.on('error', (e) => console.error('redis error:', e.message));
  }
  return g.__redis;
}

export const rkey = (...parts: string[]) => `${process.env.REDIS_PREFIX ?? 'hosxp-reset:'}${parts.join(':')}`;
