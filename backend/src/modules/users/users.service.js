import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/AppError.js';
import {
  BCRYPT_SALT_ROUNDS,
  ensureJwtSecrets,
  hashToken,
  issueTokenPair,
  toSafeUser,
} from '../auth/auth.service.js';
import { disconnectUserSockets } from '../../sockets/index.js';

export async function getUserProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      username: true,
      email: true,
      accountStatus: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'User profile not found.', 'USER_NOT_FOUND');
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  return {
    ...user,
    fullName: [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || null,
  };
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  ensureJwtSecrets();

  const user = await prisma.user.findUnique({
    where: { id: userId },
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
    throw new AppError(404, 'User account not found.', 'USER_NOT_FOUND');
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(
      403,
      'Your account has been suspended. Please contact support.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError(
      400,
      'Current password is incorrect.',
      'INVALID_CURRENT_PASSWORD',
      [
        {
          field: 'currentPassword',
          message: 'Current password is incorrect.',
        },
      ]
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
  const nextTokenVersion = (user.tokenVersion ?? 0) + 1;
  const { accessToken, refreshToken, expiresAt, refreshTokenMaxAgeMs } = issueTokenPair({
    ...user,
    tokenVersion: nextTokenVersion,
  });
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
    }),
    // Revoke all previous sessions so stolen/other-device refresh tokens cannot be reused.
    prisma.refreshSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    }),
    // Keep the current browser session signed in seamlessly with a fresh token pair.
    prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        lastUsedAt: now,
      },
    }),
  ]);

  disconnectUserSockets(user.id);

  return {
    accessToken,
    refreshToken,
    refreshTokenMaxAgeMs,
    user: toSafeUser(user),
  };
}
