import { Router } from 'express';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import {
  forgotPasswordController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  requestForgotPasswordOtpController,
  requestRegisterOtpController,
  resetPasswordWithOtpController,
  verifyRegisterOtpController,
} from './auth.controller.js';

const router = Router();

const registerLimiter = createRateLimiter({
  name: 'auth-register',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many registration attempts. Please try again in 15 minutes.',
});

const otpVerifyLimiter = createRateLimiter({
  name: 'auth-otp-verify',
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many verification attempts. Please try again in 15 minutes.',
});

const loginLimiter = createRateLimiter({
  name: 'auth-login',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

const forgotPasswordLimiter = createRateLimiter({
  name: 'auth-forgot-password',
  windowMs: 15 * 60 * 1000,
  maxRequests: 8,
  message: 'Too many password reset attempts. Please try again in 15 minutes.',
});

const refreshLimiter = createRateLimiter({
  name: 'auth-refresh',
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many session refresh requests. Please try again shortly.',
});

router.post('/register/request-otp', registerLimiter, requestRegisterOtpController);
router.post('/register/verify-otp', otpVerifyLimiter, verifyRegisterOtpController);
router.post('/register', registerLimiter, registerController);

router.post('/login', loginLimiter, loginController);
router.post('/refresh', refreshLimiter, refreshController);
router.post('/logout', logoutController);

router.post('/forgot-password/request-otp', forgotPasswordLimiter, requestForgotPasswordOtpController);
router.post('/forgot-password/reset', otpVerifyLimiter, resetPasswordWithOtpController);
router.post('/forgot-password', forgotPasswordLimiter, forgotPasswordController);

export default router;
