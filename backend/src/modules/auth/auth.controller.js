import { env } from '../../config/env.js';
import {
  validateForgotPasswordInput,
  validateForgotPasswordRequestOtpInput,
  validateForgotPasswordResetInput,
  validateLoginInput,
  validateRegisterInput,
  validateVerifyRegisterOtpInput,
} from './auth.validation.js';
import {
  loginUser,
  logoutUserSession,
  refreshUserSession,
  requestPasswordResetOtp,
  requestRegistrationOtp,
  resetPasswordWithOtp,
  verifyRegistrationOtp,
} from './auth.service.js';

export function getRefreshCookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/api/v1/auth',
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  };
}

export async function requestRegisterOtpController(req, res, next) {
  try {
    const validatedData = validateRegisterInput(req.body);
    const result = await requestRegistrationOtp(validatedData);

    return res.status(200).json({
      success: true,
      message: `A 6-digit verification code has been sent to ${result.maskedEmail}.`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyRegisterOtpController(req, res, next) {
  try {
    const validatedData = validateVerifyRegisterOtpInput(req.body);
    const user = await verifyRegistrationOtp(validatedData);

    return res.status(201).json({
      success: true,
      message: 'Email verified and account created successfully.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function registerController(req, res) {
  return res.status(403).json({
    success: false,
    message: 'Email OTP verification is required to create an account.',
    error: { code: 'OTP_REQUIRED', details: [] },
  });
}

export async function loginController(req, res, next) {
  try {
    const validatedData = validateLoginInput(req.body);
    const { accessToken, refreshToken, refreshTokenMaxAgeMs, user } =
      await loginUser(validatedData);

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions(refreshTokenMaxAgeMs));

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        accessToken,
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refreshController(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.refreshToken;
    const { accessToken, refreshToken, refreshTokenMaxAgeMs, user } =
      await refreshUserSession(rawRefreshToken);

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions(refreshTokenMaxAgeMs));

    return res.status(200).json({
      success: true,
      message: 'Session refreshed',
      data: {
        accessToken,
        user,
      },
    });
  } catch (err) {
    res.clearCookie('refreshToken', getRefreshCookieOptions());
    return next(err);
  }
}

export async function logoutController(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.refreshToken;
    await logoutUserSession(rawRefreshToken);
    res.clearCookie('refreshToken', getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Logout successful',
      data: {},
    });
  } catch (err) {
    res.clearCookie('refreshToken', getRefreshCookieOptions());
    return next(err);
  }
}

export async function requestForgotPasswordOtpController(req, res, next) {
  try {
    const validatedData = validateForgotPasswordRequestOtpInput(req.body);
    const result = await requestPasswordResetOtp(validatedData);

    return res.status(200).json({
      success: true,
      message: `A 6-digit verification code has been sent to ${result.maskedEmail}.`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function resetPasswordWithOtpController(req, res, next) {
  try {
    const validatedData = validateForgotPasswordResetInput(req.body);
    const result = await resetPasswordWithOtp(validatedData);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. Please sign in with your new password.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPasswordController(req, res) {
  return res.status(403).json({
    success: false,
    message: 'Email OTP verification is required to reset your password.',
    error: { code: 'OTP_REQUIRED', details: [] },
  });
}
