import { AppError } from '../../utils/AppError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]+$/;

export function validateRegisterInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a valid JSON object.', 'VALIDATION_ERROR');
  }

  const details = [];

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!fullName) {
    details.push({ field: 'fullName', message: 'Please enter your full name.' });
  } else if (fullName.length > 100) {
    details.push({ field: 'fullName', message: 'Full name must be 100 characters or fewer.' });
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
    fullName,
    username,
    email,
    password,
  };
}
