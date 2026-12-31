import { Router } from 'express';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import { recordPageView } from './analytics.service.js';

const router = Router();

const pageViewLimiter = createRateLimiter({
  name: 'analytics-pageview',
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Too many analytics events.',
});

router.post('/pageview', pageViewLimiter, async (req, res) => {
  const path = typeof req.body?.path === 'string' ? req.body.path : '';
  const visitorToken =
    typeof req.body?.visitorId === 'string' ? req.body.visitorId : '';

  void recordPageView({
    path,
    visitorToken,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });

  return res.status(202).json({ success: true });
});

export default router;
