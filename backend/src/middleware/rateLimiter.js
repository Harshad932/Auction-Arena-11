import { createHash } from 'node:crypto';
import { getRedisClient } from '../config/redis.js';

const INCREMENT_WITH_EXPIRY = `
  local count = redis.call('INCR', KEYS[1])
  local ttl = redis.call('PTTL', KEYS[1])
  if count == 1 or ttl < 0 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
    ttl = tonumber(ARGV[1])
  end
  return { count, ttl }
`;

function waitForRedisReady(redis, timeoutMs = 3000) {
  if (redis.status === 'ready') return Promise.resolve(true);
  if (redis.status === 'end') return Promise.resolve(false);

  return new Promise((resolve) => {
    const finish = (isReady) => {
      clearTimeout(timeout);
      redis.removeListener('ready', handleReady);
      resolve(isReady);
    };
    const handleReady = () => finish(true);
    const timeout = setTimeout(() => finish(redis.status === 'ready'), timeoutMs);
    timeout.unref?.();
    redis.once('ready', handleReady);
  });
}

export function createRateLimiter({
  name = 'default',
  windowMs = 15 * 60 * 1000,
  maxRequests = 10,
  code = 'TOO_MANY_REQUESTS',
  message = 'Too many requests. Please try again later.',
} = {}) {
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new TypeError('Rate limiter windowMs must be a positive integer.');
  }
  if (!Number.isInteger(maxRequests) || maxRequests <= 0) {
    throw new TypeError('Rate limiter maxRequests must be a positive integer.');
  }

  const redis = getRedisClient();

  return async function rateLimitMiddleware(req, res, next) {
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const clientHash = createHash('sha256').update(clientIp).digest('hex');
    const key = `rate-limit:${name}:${clientHash}`;

    try {
      if (!(await waitForRedisReady(redis))) {
        return res.status(503).json({
          success: false,
          message: 'Request protection is temporarily unavailable. Please try again shortly.',
          error: {
            code: 'RATE_LIMITER_UNAVAILABLE',
            details: [],
          },
        });
      }

      const [requestCount, ttlMs] = await redis.eval(
        INCREMENT_WITH_EXPIRY,
        1,
        key,
        windowMs
      );

      if (Number(requestCount) > maxRequests) {
        const retryAfterSeconds = Math.max(1, Math.ceil(Number(ttlMs) / 1000));
        res.set('Retry-After', String(retryAfterSeconds));
        return res.status(429).json({
          success: false,
          message,
          error: {
            code,
            details: [],
          },
        });
      }

      return next();
    } catch (error) {
      console.error(`Rate limiter '${name}' failed:`, error.message);
      return res.status(503).json({
        success: false,
        message: 'Request protection is temporarily unavailable. Please try again shortly.',
        error: {
          code: 'RATE_LIMITER_UNAVAILABLE',
          details: [],
        },
      });
    }
  };
}
