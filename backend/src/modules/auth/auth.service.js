import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { formatUserFullName } from '../../utils/userName.js';
import { disconnectUserSockets } from '../../sockets/index.js';
import { isUuid } from '../rooms/rooms.validation.js';
import { incrementDailyMetrics, recordDailyActiveUser } from '../analytics/analytics.service.js';

export const BCRYPT_SALT_ROUNDS = 12;
const DEFAULT_REFRESH_FALLBACK_MS = 7 * 24 * 60 * 60 * 1000;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('aa11-timing-equalizer-placeholder', BCRYPT_SALT_ROUNDS);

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
    {
      sub: user.id,
      username: user.username,
      type: 'access',
      tv: user.tokenVersion ?? 0,
    },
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

export function toSafeUser(user) {
  return {
    id: user.id,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
    fullName: formatUserFullName(user, null),
    username: user.username,
    email: user.email,
    accountStatus: user.accountStatus,
    role: user.role ?? 'USER',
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
        role: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw duplicateAccountError(error.meta?.target);
    }
    throw error;
  }

  void incrementDailyMetrics({ newAccounts: 1 });
  return toSafeUser(user);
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
      tokenVersion: true,
      createdAt: true,
    },
  });

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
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

  const now = new Date();
  // Enforce single active device per account:
  // bump tokenVersion & revoke all previous refresh sessions WITHOUT modifying any room memberships.
  const { accessToken, refreshToken, expiresAt, refreshTokenMaxAgeMs, safeUser, revokedOtherSession } =
    await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: { tokenVersion: { increment: 1 } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          username: true,
          email: true,
          accountStatus: true,
          role: true,
          tokenVersion: true,
          createdAt: true,
        },
      });

      const revoked = await tx.refreshSession.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      });

      const pair = issueTokenPair(updatedUser);

      await tx.refreshSession.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(pair.refreshToken),
          expiresAt: pair.expiresAt,
          lastUsedAt: now,
        },
      });

      return {
        ...pair,
        safeUser: toSafeUser(updatedUser),
        revokedOtherSession: revoked.count > 0,
      };
    });

  if (revokedOtherSession) {
    disconnectUserSockets(user.id, { reason: 'LOGGED_IN_ELSEWHERE' });
  } else {
    disconnectUserSockets(user.id);
  }

  void recordDailyActiveUser(user.id);

  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAgeMs,
    user: safeUser,
  };
}

export async function refreshUserSession(rawRefreshToken) {
  ensureJwtSecrets();

  if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
    throw new AppError(401, 'Authentication session not found.', 'REFRESH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, env.jwtRefreshSecret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Your session has expired. Please sign in again.', 'INVALID_REFRESH_TOKEN');
  }

  if (!payload || payload.type !== 'refresh' || !payload.sub || !isUuid(payload.sub)) {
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
          role: true,
          tokenVersion: true,
          createdAt: true,
        },
      },
    },
  });

  if (!existingSession || !existingSession.user) {
    throw new AppError(401, 'Invalid authentication session.', 'INVALID_REFRESH_SESSION');
  }

  if (existingSession.revokedAt) {
    // Possible refresh token replay: revoke all active sessions and bump tokenVersion.
    await prisma.$transaction([
      prisma.refreshSession.updateMany({
        where: {
          userId: existingSession.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      }),
      prisma.user.update({
        where: { id: existingSession.userId },
        data: { tokenVersion: { increment: 1 } },
      }),
    ]);
    disconnectUserSockets(existingSession.userId);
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

  const rotated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.refreshSession.updateMany({
      where: { id: existingSession.id, revokedAt: null },
      data: {
        revokedAt: now,
        lastUsedAt: now,
      },
    });
    if (claimed.count !== 1) {
      await tx.refreshSession.updateMany({
        where: { userId: existingSession.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.user.update({
        where: { id: existingSession.userId },
        data: { tokenVersion: { increment: 1 } },
      });
      return false;
    }
    await tx.refreshSession.create({
      data: {
        userId: existingSession.user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        lastUsedAt: now,
      },
    });
    return true;
  });

  if (!rotated) {
    disconnectUserSockets(existingSession.userId);
    throw new AppError(401, 'Session is no longer valid. Please sign in again.', 'INVALID_REFRESH_SESSION');
  }

  void recordDailyActiveUser(existingSession.user.id);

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
  const existing = await prisma.refreshSession.findFirst({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });
  if (!existing) return;

  await prisma.$transaction([
    prisma.refreshSession.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: existing.userId },
      data: { tokenVersion: { increment: 1 } },
    }),
  ]);
  disconnectUserSockets(existing.userId);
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
      data: { passwordHash, tokenVersion: { increment: 1 } },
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

  disconnectUserSockets(user.id);

  return {
    username: user.username,
    email: user.email,
  };
}
