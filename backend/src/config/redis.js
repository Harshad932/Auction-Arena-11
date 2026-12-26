import Redis from 'ioredis';
import { env } from './env.js';

let lastRedisErrorLogAt = 0;

export function createRedisClient() {
  const client = new Redis(env.redisUrl, {
    lazyConnect: false,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
    retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
  });

  client.on('error', (error) => {
    const now = Date.now();
    if (now - lastRedisErrorLogAt >= 30_000) {
      console.warn(`[redis] Connection unavailable: ${error.message}`);
      lastRedisErrorLogAt = now;
    }
  });

  return client;
}

let sharedRedisClient;

export function getRedisClient() {
  if (!sharedRedisClient) {
    sharedRedisClient = createRedisClient();
  }
  return sharedRedisClient;
}

export async function closeRedisClient() {
  if (!sharedRedisClient) return;
  const client = sharedRedisClient;
  sharedRedisClient = undefined;
  try {
    if (client.status !== 'end') {
      await client.quit();
    }
  } catch {
    client.disconnect();
  }
}
