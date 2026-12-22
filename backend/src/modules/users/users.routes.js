import { Router } from 'express';
import { authenticate } from '../../middleware/authMiddleware.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import { changePasswordController, getMeController } from './users.controller.js';

const router = Router();

const changePasswordLimiter = createRateLimiter({
  name: 'users-change-password',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many password change attempts. Please try again in 15 minutes.',
});

router.use(authenticate);

router.get('/me', getMeController);
router.post('/change-password', changePasswordLimiter, changePasswordController);

export default router;
