import { env } from '../../config/env.js';
import {
  validateForgotPasswordInput,
  validateLoginInput,
  validateRegisterInput,
} from './auth.validation.js';
import {
  loginUser,
  logoutUserSession,
  refreshUserSession,
  registerUser,
  resetPasswordByIdentity,
} from './auth.service.js';

export function getRefreshCookieOptions(maxAge) {
  const isCrossSite = env.cookieSameSite === 'none';
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production' || isCrossSite,
    sameSite: env.cookieSameSite,
    path: '/api/v1/auth',
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  };
}

export async function registerController(req, res, next) {
  try {
    const validatedData = validateRegisterInput(req.body);
    const user = await registerUser(validatedData);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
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
    // Only clear cookie on auth rejection (401/403), never on transient 500/503 DB errors.
    if (err?.statusCode === 401 || err?.statusCode === 403) {
      res.clearCookie('refreshToken', getRefreshCookieOptions());
    }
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

export async function forgotPasswordController(req, res, next) {
  try {
    const validatedData = validateForgotPasswordInput(req.body);
    const result = await resetPasswordByIdentity(validatedData);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. Please sign in with your new password.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
