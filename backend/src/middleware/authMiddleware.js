import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { isUuid } from '../modules/rooms/rooms.validation.js';

export async function authenticate(req, res, next) {
  try {
    if (!env.jwtAccessSecret) {
      throw new AppError(
        500,
        'Authentication service is not configured properly.',
        'AUTH_CONFIG_ERROR'
      );
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string') {
      throw new AppError(401, 'Authentication required. Please sign in.', 'UNAUTHORIZED');
    }

    const [scheme, token] = authHeader.split(' ');
    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
      throw new AppError(401, 'Invalid authorization header format.', 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        throw new AppError(401, 'Access token expired.', 'TOKEN_EXPIRED');
      }
      throw new AppError(401, 'Invalid access token.', 'UNAUTHORIZED');
    }

    if (!payload || payload.type !== 'access' || !payload.sub || !isUuid(payload.sub)) {
      throw new AppError(401, 'Invalid access token.', 'UNAUTHORIZED');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        accountStatus: true,
        role: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new AppError(401, 'Account no longer exists. Please sign in again.', 'UNAUTHORIZED');
    }

    if (user.accountStatus !== 'ACTIVE') {
      throw new AppError(
        403,
        'Your account has been suspended. Please contact support.',
        'ACCOUNT_SUSPENDED'
      );
    }

    if (typeof payload.tv === 'number' && payload.tv !== user.tokenVersion) {
      throw new AppError(401, 'Session is no longer valid. Please sign in again.', 'TOKEN_REVOKED');
    }

    req.user = {
      id: user.id,
      accountStatus: user.accountStatus,
      role: user.role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
