import { Router } from 'express';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  forgotPasswordController,
  loginController,
  logoutController,
  refreshController,
  registerController,
} from './auth.controller.js';

const router = Router();

const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many registration attempts. Please try again in 15 minutes.',
});

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

const forgotPasswordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many password reset attempts. Please try again in 15 minutes.',
});

const refreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many session refresh requests. Please try again shortly.',
});

router.post('/register', registerLimiter, registerController);
router.post('/login', loginLimiter, loginController);
router.post('/refresh', refreshLimiter, refreshController);
router.post('/logout', logoutController);
router.post('/forgot-password', forgotPasswordLimiter, forgotPasswordController);

export default router;
