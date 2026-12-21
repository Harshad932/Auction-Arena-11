import Redis from 'ioredis';
import { env } from './env.js';

export function createRedisClient() {
  return new Redis(env.redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: null,
  });
}
