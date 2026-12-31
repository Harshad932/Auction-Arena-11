import { AppError } from '../utils/AppError.js';

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'ADMIN') {
    return next(new AppError(403, 'Administrator access required.', 'FORBIDDEN'));
  }
  return next();
}
