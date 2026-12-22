export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 10,
  code = 'TOO_MANY_REQUESTS',
  message = 'Too many requests. Please try again later.',
} = {}) {
  const hits = new Map();

  // Periodically prune expired entries to prevent unbounded memory growth.
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 60 * 1000));

  cleanupTimer.unref?.();

  return function rateLimitMiddleware(req, res, next) {
    const clientKey = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = hits.get(clientKey);

    if (!existing || existing.resetAt <= now) {
      hits.set(clientKey, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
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

    existing.count += 1;
    return next();
  };
}
