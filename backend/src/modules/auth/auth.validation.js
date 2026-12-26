import { AppError } from '../../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]+$/;

function ensureBodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }
}

export function validateRegisterInput(body) {
  ensureBodyObject(body);

  const details = [];

  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!firstName) {
    details.push({ field: 'firstName', message: 'Please enter your first name.' });
  } else if (firstName.length > 50) {
    details.push({ field: 'firstName', message: 'First name must be 50 characters or fewer.' });
  }

  if (!lastName) {
    details.push({ field: 'lastName', message: 'Please enter your last name.' });
  } else if (lastName.length > 50) {
    details.push({ field: 'lastName', message: 'Last name must be 50 characters or fewer.' });
  }

  if (!username) {
    details.push({ field: 'username', message: 'Username is required.' });
  } else if (username.length < 3 || username.length > 30) {
    details.push({
      field: 'username',
      message: 'Username must be between 3 and 30 characters.',
    });
  } else if (!USERNAME_REGEX.test(username)) {
    details.push({
      field: 'username',
      message: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    });
  }

  if (!email) {
    details.push({ field: 'email', message: 'Email address is required.' });
  } else if (email.length > 255 || !EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'Enter a valid email address.' });
  }

  if (!password) {
    details.push({ field: 'password', message: 'Password is required.' });
  } else if (password.length < 8) {
    details.push({ field: 'password', message: 'Password must be at least 8 characters.' });
  } else if (Buffer.byteLength(password, 'utf8') > 72) {
    details.push({
      field: 'password',
      message: 'Password must be 72 bytes or fewer.',
    });
  }

  if (!confirmPassword) {
    details.push({ field: 'confirmPassword', message: 'Please confirm your password.' });
  } else if (password !== confirmPassword) {
    details.push({ field: 'confirmPassword', message: 'Passwords must match.' });
  }

  if (details.length > 0) {
    throw new AppError(400, 'Please fix the highlighted fields and try again.', 'VALIDATION_ERROR', details);
  }

  return {
    firstName,
    lastName,
    username,
    email,
    password,
  };
}

export function validateLoginInput(body) {
  ensureBodyObject(body);

  const details = [];

  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier) {
    details.push({ field: 'identifier', message: 'Please enter your username or email.' });
  } else if (identifier.length > 255) {
    details.push({ field: 'identifier', message: 'Username or email is too long.' });
  }

  if (!password) {
    details.push({ field: 'password', message: 'Please enter your password.' });
  } else if (Buffer.byteLength(password, 'utf8') > 72) {
    details.push({ field: 'password', message: 'Invalid password length.' });
  }

  if (details.length > 0) {
    throw new AppError(
      400,
      details.length === 1 ? details[0].message : 'Please enter your username or email and password.',
      'VALIDATION_ERROR',
      details
    );
  }

  return {
    identifier,
    password,
  };
}

export function validateForgotPasswordInput(body) {
  ensureBodyObject(body);

  const details = [];

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!email) {
    details.push({ field: 'email', message: 'Email address is required.' });
  } else if (email.length > 255 || !EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'Enter a valid email address.' });
  }

  if (!username) {
    details.push({ field: 'username', message: 'Username is required.' });
  } else if (username.length < 3 || username.length > 30) {
    details.push({
      field: 'username',
      message: 'Username must be between 3 and 30 characters.',
    });
  } else if (!USERNAME_REGEX.test(username)) {
    details.push({
      field: 'username',
      message: 'Username may only contain letters, numbers, dots, underscores, and hyphens.',
    });
  }

  if (!newPassword) {
    details.push({ field: 'newPassword', message: 'Please enter a new password.' });
  } else if (newPassword.length < 8) {
    details.push({
      field: 'newPassword',
      message: 'Your new password must be at least 8 characters.',
    });
  } else if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    details.push({
      field: 'newPassword',
      message: 'Your new password must be 72 bytes or fewer.',
    });
  }

  if (!confirmPassword) {
    details.push({ field: 'confirmPassword', message: 'Please confirm your new password.' });
  } else if (newPassword !== confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'Your new password and confirmation do not match.',
    });
  }

  if (details.length > 0) {
    throw new AppError(
      400,
      details[0].message,
      'VALIDATION_ERROR',
      details
    );
  }

  return {
    email,
    username,
    newPassword,
  };
}

const OTP_REGEX = /^\d{6}$/;

export function validateVerifyRegisterOtpInput(body) {
  ensureBodyObject(body);
  const details = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const otp = typeof body.otp === 'string' ? body.otp.trim() : '';

  if (!email || email.length > 255 || !EMAIL_REGEX.test(email)) {
    details.push({ field: 'email', message: 'Enter a valid email address.' });
  }
  if (!OTP_REGEX.test(otp)) {
    details.push({ field: 'otp', message: 'Enter the 6-digit numeric verification code.' });
  }

  if (details.length > 0) {
    throw new AppError(400, details[0].message, 'VALIDATION_ERROR', details);
  }
  return { email, otp };
}

export function validateForgotPasswordRequestOtpInput(body) {
  ensureBodyObject(body);
  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';

  if (!identifier) {
    throw new AppError(
      400,
      'Please enter your registered email address or username.',
      'VALIDATION_ERROR',
      [{ field: 'identifier', message: 'Please enter your registered email address or username.' }]
    );
  }
  if (identifier.length > 255) {
    throw new AppError(400, 'Email address or username is too long.', 'VALIDATION_ERROR');
  }
  return { identifier };
}

export function validateForgotPasswordResetInput(body) {
  ensureBodyObject(body);
  const details = [];

  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!identifier) {
    details.push({
      field: 'identifier',
      message: 'Please enter your registered email address or username.',
    });
  } else if (identifier.length > 255) {
    details.push({ field: 'identifier', message: 'Email address or username is too long.' });
  }

  if (!OTP_REGEX.test(otp)) {
    details.push({ field: 'otp', message: 'Enter the 6-digit numeric verification code.' });
  }

  if (!newPassword) {
    details.push({ field: 'newPassword', message: 'Please enter a new password.' });
  } else if (newPassword.length < 8) {
    details.push({
      field: 'newPassword',
      message: 'Your new password must be at least 8 characters.',
    });
  } else if (Buffer.byteLength(newPassword, 'utf8') > 72) {
    details.push({
      field: 'newPassword',
      message: 'Your new password must be 72 bytes or fewer.',
    });
  }

  if (!confirmPassword) {
    details.push({ field: 'confirmPassword', message: 'Please confirm your new password.' });
  } else if (newPassword !== confirmPassword) {
    details.push({
      field: 'confirmPassword',
      message: 'Your new password and confirmation do not match.',
    });
  }

  if (details.length > 0) {
    throw new AppError(400, details[0].message, 'VALIDATION_ERROR', details);
  }

  return { identifier, otp, newPassword };
}
