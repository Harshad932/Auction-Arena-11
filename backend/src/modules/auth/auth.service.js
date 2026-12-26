import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { sendOtpEmail } from '../../services/emailService.js';
import { AppError } from '../../utils/AppError.js';

export const BCRYPT_SALT_ROUNDS = 12;
const DEFAULT_REFRESH_FALLBACK_MS = 7 * 24 * 60 * 60 * 1000;
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!domain) return '***';
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local[0]}${'*'.repeat(Math.min(4, local.length - 2))}${local[local.length - 1]}@${domain}`;
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtpCode(purpose, email, otp) {
  return crypto
    .createHash('sha256')
    .update(`${purpose}:${String(email).trim().toLowerCase()}:${String(otp).trim()}`)
    .digest('hex');
}

function isOtpHashMatch(expectedHash, providedHash) {
  const a = Buffer.from(expectedHash, 'hex');
  const b = Buffer.from(providedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function ensureJwtSecrets() {
  if (!env.jwtAccessSecret || !env.jwtRefreshSecret) {
    throw new AppError(
      500,
      'Authentication service is not configured properly.',
      'AUTH_CONFIG_ERROR'
    );
  }
}

export function issueTokenPair(user) {
  const accessToken = jwt.sign(
    { sub: user.id, username: user.username, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

  const refreshToken = jwt.sign(
    { sub: user.id, jti: crypto.randomUUID(), type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );

  const decodedRefresh = jwt.decode(refreshToken);
  const expiresAt = decodedRefresh?.exp
    ? new Date(decodedRefresh.exp * 1000)
    : new Date(Date.now() + DEFAULT_REFRESH_FALLBACK_MS);
  const refreshTokenMaxAgeMs = Math.max(0, expiresAt.getTime() - Date.now());

  return {
    accessToken,
    refreshToken,
    expiresAt,
    refreshTokenMaxAgeMs,
  };
}

export function formatUserName(user) {
  return [user?.firstName, user?.lastName]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(' ');
}

export function toSafeUser(user) {
  return {
    id: user.id,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    username: user.username,
    email: user.email,
    accountStatus: user.accountStatus,
    ...(user.createdAt ? { createdAt: user.createdAt } : {}),
  };
}

function duplicateAccountError(target) {
  const targetText = Array.isArray(target) ? target.join(' ').toLowerCase() : String(target ?? '').toLowerCase();
  const details = [];

  if (targetText.includes('username')) {
    details.push({
      field: 'username',
      message: 'This username is already taken. Please choose another.',
    });
  }
  if (targetText.includes('email')) {
    details.push({
      field: 'email',
      message: 'An account with this email address already exists.',
    });
  }
  if (details.length === 0) {
    details.push(
      { field: 'username', message: 'This username is already taken. Please choose another.' },
      { field: 'email', message: 'An account with this email address already exists.' }
    );
  }

  const message =
    details.length === 1
      ? details[0].message
      : 'Username and email address are already registered.';

  return new AppError(409, message, 'DUPLICATE_ACCOUNT', details);
}

export async function registerUser({ firstName, lastName, username, email, password }) {
  const existingUsers = await prisma.user.findMany({
    where: {
      OR: [
        { username: { equals: username, mode: 'insensitive' } },
        { email: { equals: email, mode: 'insensitive' } },
      ],
    },
    select: {
      username: true,
      email: true,
    },
  });

  if (existingUsers.length > 0) {
    const details = [];
    const usernameTaken = existingUsers.some(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );
    const emailTaken = existingUsers.some(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );

    if (usernameTaken) {
      details.push({
        field: 'username',
        message: 'This username is already taken. Please choose another.',
      });
    }
    if (emailTaken) {
      details.push({
        field: 'email',
        message: 'An account with this email address already exists.',
      });
    }

    const message =
      details.length === 1
        ? details[0].message
        : 'Username and email address are already registered.';

    throw new AppError(409, message, 'DUPLICATE_ACCOUNT', details);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        username,
        email,
        passwordHash,
        accountStatus: 'ACTIVE',
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        username: true,
        email: true,
        accountStatus: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw duplicateAccountError(error.meta?.target);
    }
    throw error;
  }

  return user;
}

export async function loginUser({ identifier, password }) {
  ensureJwtSecrets();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { username: { equals: identifier, mode: 'insensitive' } },
        { email: { equals: identifier, mode: 'insensitive' } },
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      username: true,
      email: true,
      passwordHash: true,
      accountStatus: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const { accessToken, refreshToken, expiresAt, refreshTokenMaxAgeMs } = issueTokenPair(user);

  await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      lastUsedAt: new Date(),
    },
  });

  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAgeMs,
    user: toSafeUser(user),
  };
}

export async function refreshUserSession(rawRefreshToken) {
  ensureJwtSecrets();

  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    throw new AppError(401, 'Authentication session not found.', 'REFRESH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret);
  } catch {
    throw new AppError(401, 'Your session has expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');
  }

  if (!payload || payload.type !== 'refresh' || !payload.sub) {
    throw new AppError(401, 'Invalid authentication session.', 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingSession = await prisma.refreshSession.findFirst({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          username: true,
          email: true,
          accountStatus: true,
          createdAt: true,
        },
      },
    },
  });

  if (!existingSession || !existingSession.user) {
    throw new AppError(401, 'Invalid authentication session.', 'INVALID_REFRESH_SESSION');
  }

  if (existingSession.revokedAt) {
    // Possible refresh token replay: revoke all active sessions for this user.
    await prisma.refreshSession.updateMany({
      where: {
        userId: existingSession.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
    throw new AppError(401, 'Session is no longer valid. Please sign in again.', 'INVALID_REFRESH_SESSION');
  }

  if (existingSession.expiresAt <= new Date()) {
    throw new AppError(401, 'Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  }

  if (existingSession.user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const { accessToken, refreshToken, expiresAt, refreshTokenMaxAgeMs } = issueTokenPair(
    existingSession.user
  );
  const now = new Date();

  await prisma.$transaction([
    prisma.refreshSession.update({
      where: { id: existingSession.id },
      data: {
        revokedAt: now,
        lastUsedAt: now,
      },
    }),
    prisma.refreshSession.create({
      data: {
        userId: existingSession.user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        lastUsedAt: now,
      },
    }),
  ]);

  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAgeMs,
    user: toSafeUser(existingSession.user),
  };
}

export async function logoutUserSession(rawRefreshToken) {
  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshSession.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function resetPasswordByIdentity({ email, username, newPassword }) {
  const user = await prisma.user.findFirst({
    where: {
      AND: [
        { email: { equals: email, mode: 'insensitive' } },
        { username: { equals: username, mode: 'insensitive' } },
      ],
    },
    select: {
      id: true,
      email: true,
      username: true,
      passwordHash: true,
      accountStatus: true,
    },
  });

  if (!user) {
    throw new AppError(
      400,
      'Email address and username do not match any account.',
      'IDENTITY_MISMATCH'
    );
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const isSameAsCurrent = await bcrypt.compare(newPassword, user.passwordHash);
  if (isSameAsCurrent) {
    throw new AppError(
      400,
      'New password cannot be the same as your current password.',
      'SAME_PASSWORD',
      [
        {
          field: 'newPassword',
          message: 'New password cannot be the same as your current password.',
        },
      ]
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.refreshSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    }),
  ]);

  return {
    username: user.username,
    email: user.email,
  };
}

async function assertNoDuplicateAccount(username, email) {
  const existingUsers = await prisma.user.findMany({
    where: {
      OR: [
        { username: { equals: username, mode: 'insensitive' } },
        { email: { equals: email, mode: 'insensitive' } },
      ],
    },
    select: { username: true, email: true },
  });

  if (existingUsers.length > 0) {
    const details = [];
    if (existingUsers.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      details.push({
        field: 'username',
        message: 'This username is already taken. Please choose another.',
      });
    }
    if (existingUsers.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      details.push({
        field: 'email',
        message: 'An account with this email address already exists.',
      });
    }
    const message =
      details.length === 1
        ? details[0].message
        : 'Username and email address are already registered.';
    throw new AppError(409, message, 'DUPLICATE_ACCOUNT', details);
  }
}

async function checkOtpResendCooldown(email, purpose) {
  const latest = await prisma.emailOtp.findFirst({
    where: {
      email,
      purpose,
      consumedAt: null,
      resendAvailableAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
    select: { resendAvailableAt: true },
  });
  if (latest) {
    const waitSec = Math.max(1, Math.ceil((latest.resendAvailableAt.getTime() - Date.now()) / 1000));
    throw new AppError(
      429,
      `Please wait ${waitSec}s before requesting a new verification code.`,
      'OTP_COOLDOWN'
    );
  }
}

async function consumeAndVerifyOtp({ email, purpose, otp }) {
  const record = await prisma.emailOtp.findFirst({
    where: {
      email,
      purpose,
      consumedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!record) {
    throw new AppError(
      400,
      'No active verification code found. Please request a new code.',
      'OTP_NOT_FOUND'
    );
  }

  const now = new Date();
  if (record.expiresAt <= now) {
    await prisma.emailOtp.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });
    throw new AppError(
      400,
      'This verification code has expired. Please request a new code.',
      'OTP_EXPIRED'
    );
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await prisma.emailOtp.update({
      where: { id: record.id },
      data: { consumedAt: now },
    });
    throw new AppError(
      429,
      'Too many invalid attempts. Please request a new verification code.',
      'OTP_ATTEMPTS_EXCEEDED'
    );
  }

  const providedHash = hashOtpCode(purpose, email, otp);
  if (!isOtpHashMatch(record.codeHash, providedHash)) {
    const nextAttempts = record.attempts + 1;
    await prisma.emailOtp.update({
      where: { id: record.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= OTP_MAX_ATTEMPTS ? { consumedAt: now } : {}),
      },
    });
    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
    throw new AppError(
      400,
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt(s) remaining.`
        : 'Too many invalid attempts. Please request a new verification code.',
      'INVALID_OTP',
      [{ field: 'otp', message: remaining > 0 ? `Invalid code (${remaining} left).` : 'Request a new code.' }]
    );
  }

  return record;
}

export async function requestRegistrationOtp({ firstName, lastName, username, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  await assertNoDuplicateAccount(username, normalizedEmail);
  await checkOtpResendCooldown(normalizedEmail, 'REGISTER_VERIFY');

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const otp = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS);

  const createdOtp = await prisma.$transaction(async (tx) => {
    await tx.emailOtp.updateMany({
      where: {
        email: normalizedEmail,
        purpose: 'REGISTER_VERIFY',
        consumedAt: null,
      },
      data: { consumedAt: now },
    });
    return tx.emailOtp.create({
      data: {
        email: normalizedEmail,
        purpose: 'REGISTER_VERIFY',
        codeHash: hashOtpCode('REGISTER_VERIFY', normalizedEmail, otp),
        payload: { firstName, lastName, username, passwordHash },
        expiresAt,
        resendAvailableAt,
      },
    });
  });

  try {
    await sendOtpEmail({
      to: normalizedEmail,
      purpose: 'REGISTER_VERIFY',
      otp,
      recipientName: formatUserName({ firstName, lastName }) || username,
      expiresMinutes: 10,
    });
  } catch (err) {
    // Delete the unsent OTP so user isn't blocked by cooldown after fixing email/service config.
    await prisma.emailOtp.delete({ where: { id: createdOtp.id } }).catch(() => {});
    throw err;
  }

  return {
    email: normalizedEmail,
    maskedEmail: maskEmail(normalizedEmail),
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

export async function verifyRegistrationOtp({ email, otp }) {
  const normalizedEmail = email.trim().toLowerCase();
  const otpRecord = await consumeAndVerifyOtp({
    email: normalizedEmail,
    purpose: 'REGISTER_VERIFY',
    otp,
  });

  const payload = otpRecord.payload || {};
  const firstName = typeof payload.firstName === 'string' ? payload.firstName : '';
  const lastName = typeof payload.lastName === 'string' ? payload.lastName : '';
  const username = typeof payload.username === 'string' ? payload.username : '';
  const passwordHash = typeof payload.passwordHash === 'string' ? payload.passwordHash : '';

  if (!firstName || !lastName || !username || !passwordHash) {
    throw new AppError(
      400,
      'Registration session expired. Please submit your details again.',
      'OTP_PAYLOAD_INVALID'
    );
  }

  const now = new Date();
  let user;
  try {
    user = await prisma.$transaction(async (tx) => {
      const marked = await tx.emailOtp.updateMany({
        where: { id: otpRecord.id, consumedAt: null },
        data: { consumedAt: now },
      });
      if (marked.count === 0) {
        throw new AppError(400, 'This verification code has already been used.', 'OTP_USED');
      }

      return tx.user.create({
        data: {
          firstName,
          lastName,
          username,
          email: normalizedEmail,
          passwordHash,
          emailVerified: true,
          emailVerifiedAt: now,
          accountStatus: 'ACTIVE',
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          username: true,
          email: true,
          emailVerified: true,
          accountStatus: true,
          createdAt: true,
        },
      });
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw duplicateAccountError(error.meta?.target);
    }
    throw error;
  }

  return user;
}

export async function requestPasswordResetOtp({ identifier }) {
  const cleanIdentifier = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: cleanIdentifier, mode: 'insensitive' } },
        { username: { equals: cleanIdentifier, mode: 'insensitive' } },
      ],
    },
    select: {
      id: true,
      email: true,
      username: true,
      firstName: true,
      lastName: true,
      accountStatus: true,
    },
  });

  if (!user) {
    throw new AppError(
      404,
      'No account found with that email address or username.',
      'ACCOUNT_NOT_FOUND',
      [{ field: 'identifier', message: 'No account found with that email address or username.' }]
    );
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  await checkOtpResendCooldown(normalizedEmail, 'PASSWORD_RESET');

  const otp = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS);

  const createdOtp = await prisma.$transaction(async (tx) => {
    await tx.emailOtp.updateMany({
      where: {
        email: normalizedEmail,
        purpose: 'PASSWORD_RESET',
        consumedAt: null,
      },
      data: { consumedAt: now },
    });
    return tx.emailOtp.create({
      data: {
        email: normalizedEmail,
        purpose: 'PASSWORD_RESET',
        codeHash: hashOtpCode('PASSWORD_RESET', normalizedEmail, otp),
        payload: { userId: user.id },
        expiresAt,
        resendAvailableAt,
      },
    });
  });

  try {
    await sendOtpEmail({
      to: normalizedEmail,
      purpose: 'PASSWORD_RESET',
      otp,
      recipientName: formatUserName(user) || user.username,
      expiresMinutes: 10,
    });
  } catch (err) {
    await prisma.emailOtp.delete({ where: { id: createdOtp.id } }).catch(() => {});
    throw err;
  }

  return {
    maskedEmail: maskEmail(normalizedEmail),
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

export async function resetPasswordWithOtp({ identifier, otp, newPassword }) {
  const cleanIdentifier = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: cleanIdentifier, mode: 'insensitive' } },
        { username: { equals: cleanIdentifier, mode: 'insensitive' } },
      ],
    },
    select: {
      id: true,
      email: true,
      username: true,
      passwordHash: true,
      accountStatus: true,
    },
  });

  if (!user) {
    throw new AppError(
      404,
      'No account found with that email address or username.',
      'ACCOUNT_NOT_FOUND'
    );
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const normalizedEmail = user.email.trim().toLowerCase();
  const otpRecord = await consumeAndVerifyOtp({
    email: normalizedEmail,
    purpose: 'PASSWORD_RESET',
    otp,
  });

  const isSameAsCurrent = await bcrypt.compare(newPassword, user.passwordHash);
  if (isSameAsCurrent) {
    throw new AppError(
      400,
      'New password cannot be the same as your current password.',
      'SAME_PASSWORD',
      [
        {
          field: 'newPassword',
          message: 'New password cannot be the same as your current password.',
        },
      ]
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const marked = await tx.emailOtp.updateMany({
      where: { id: otpRecord.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (marked.count === 0) {
      throw new AppError(400, 'This verification code has already been used.', 'OTP_USED');
    }
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        emailVerified: true,
        emailVerifiedAt: now,
      },
    });
    await tx.refreshSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });

  return {
    username: user.username,
    maskedEmail: maskEmail(normalizedEmail),
  };
}
