import { AppError } from '../../utils/AppError.js';

function ensureBodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }
}

export function validateChangePasswordInput(body) {
  ensureBodyObject(body);

  const details = [];

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!currentPassword) {
    details.push({
      field: 'currentPassword',
      message: 'Please enter your current password.',
    });
  } else if (Buffer.byteLength(currentPassword, 'utf8') > 72) {
    details.push({
      field: 'currentPassword',
      message: 'Current password is invalid.',
    });
  }

  if (!newPassword) {
    details.push({
      field: 'newPassword',
      message: 'Please enter a new password.',
    });
  } else if (newPassword.length < 8) {
    details.push({
      field: 'newPassword',
      message: 'New password must be at least 8 characters.',
    });
  } else if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    details.push({
      field: 'newPassword',
      message: 'New password must be 72 bytes or fewer.',
    });
  } else if (currentPassword && newPassword === currentPassword) {
    details.push({
      field: 'newPassword',
      message: 'New password cannot be the same as your current password.',
    });
  }

  if (!confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'Please confirm your new password.',
    });
  } else if (newPassword !== confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'New password and confirmation do not match.',
    });
  }

  if (details.length > 0) {
    throw new AppError(400, details[0].message, 'VALIDATION_ERROR', details);
  }

  return {
    currentPassword,
    newPassword,
  };
}
