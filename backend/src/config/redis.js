import Redis from 'ioredis';
import { env } from './env.js';

export function createRedisClient() {
  return new Redis(env.redisUrl, {
    lazyConnect: false,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 3000,
    retryStrategy: (attempt) => Math.min(attempt * 250, 3000),
  });
}

let sharedRedisClient;

export function getRedisClient() {
  if (!sharedRedisClient) {
    sharedRedisClient = createRedisClient();
  }
  return sharedRedisClient;
}
