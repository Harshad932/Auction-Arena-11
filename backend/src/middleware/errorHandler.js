import { Prisma } from '@prisma/client';
import { recordSystemLog } from '../utils/systemTelemetry.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: {
      code: 'NOT_FOUND',
      details: [],
    },
  });
}

function mapPrismaError(err) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002': {
        const rawTarget = err.meta?.target;
        const targets = Array.isArray(rawTarget)
          ? rawTarget.map((t) => String(t))
          : typeof rawTarget === 'string' && rawTarget
            ? [rawTarget]
            : [];
        const isUsername = targets.some((t) => t.toLowerCase().includes('username'));
        const isEmail = targets.some((t) => t.toLowerCase().includes('email'));
        if (isUsername || isEmail) {
          const details = [];
          if (isUsername) {
            details.push({
              field: 'username',
              message: 'This username is already taken. Please choose another.',
            });
          }
          if (isEmail) {
            details.push({
              field: 'email',
              message: 'An account with this email address already exists.',
            });
          }
          const message =
            details.length === 1
              ? details[0].message
              : 'An account with these details already exists.';
          return {
            statusCode: 409,
            code: 'DUPLICATE_ACCOUNT',
            message,
            details,
          };
        }

        const fieldText = targets.length > 0 ? targets.join(', ') : 'value';
        return {
          statusCode: 409,
          code: 'DUPLICATE_CONFLICT',
          message: `A record with this ${fieldText} already exists.`,
          details: [],
        };
      }
      case 'P2000':
        return {
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: 'One or more fields exceed the allowed length.',
          details: [],
        };
      case 'P2003':
        return {
          statusCode: 409,
          code: 'CONFLICT',
          message: 'Referenced record conflict occurred.',
          details: [],
        };
      case 'P2025':
        return {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Requested record was not found.',
          details: [],
        };
      case 'P2021':
      case 'P2022':
        return {
          statusCode: 503,
          code: 'DATABASE_SCHEMA_ERROR',
          message: 'Database schema is not up to date. Please run database migrations.',
          details: [],
        };
      default:
        return {
          statusCode: 500,
          code: 'DATABASE_ERROR',
          message: 'A database error occurred. Please try again later.',
          details: [],
        };
    }
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    return {
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database connection unavailable. Please try again later.',
      details: [],
    };
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid data supplied to the database operation.',
      details: [],
    };
  }

  return null;
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  if (!err) {
    return res.status(500).json({
      success: false,
      message: 'Internal server error. Please try again later.',
      error: { code: 'INTERNAL_SERVER_ERROR', details: [] },
    });
  }

  // Handle malformed JSON request bodies from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body.',
      error: {
        code: 'INVALID_JSON',
        details: [],
      },
    });
  }

  // Handle oversized request payloads
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload is too large.',
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        details: [],
      },
    });
  }

  const prismaMapped = mapPrismaError(err);
  if (prismaMapped) {
    if (prismaMapped.statusCode >= 500) {
      console.error('Database error:', err);
    }
    return res.status(prismaMapped.statusCode).json({
      success: false,
      message: prismaMapped.message,
      error: {
        code: prismaMapped.code,
        details: prismaMapped.details,
      },
    });
  }

  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const message =
    statusCode >= 500 && !err.isOperational
      ? 'Internal server error. Please try again later.'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error('Unhandled server error:', err);
    recordSystemLog('error', 'api', `${req.method} ${req.originalUrl}: ${err.message || message}`);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    error: {
      code,
      details: err.details || [],
    },
  });
}
