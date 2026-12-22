import { getRefreshCookieOptions } from '../auth/auth.controller.js';
import { validateChangePasswordInput } from './users.validation.js';
import { changeUserPassword, getUserProfile } from './users.service.js';

export async function getMeController(req, res, next) {
  try {
    const user = await getUserProfile(req.user.id);

    return res.status(200).json({
      success: true,
      message: 'Profile fetched successfully',
      data: {
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePasswordController(req, res, next) {
  try {
    const validatedData = validateChangePasswordInput(req.body);
    const { accessToken, refreshToken, refreshTokenMaxAgeMs, user } =
      await changeUserPassword(req.user.id, validatedData);

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions(refreshTokenMaxAgeMs));

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
      data: {
        accessToken,
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}
