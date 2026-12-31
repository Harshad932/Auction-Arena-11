import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env, isAllowedOrigin } from './config/env.js';
import { checkDatabaseConnection } from './config/prisma.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import roomsRoutes from './modules/rooms/rooms.routes.js';
import auctionRoutes from './modules/auction/auction.routes.js';
import squadRoutes from './modules/squad/squad.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import { UPLOADS_ROOT } from './modules/admin/admin.service.js';

const app = express();

app.set('trust proxy', env.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
  })
);
app.use(cookieParser());
app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '7d' }));
app.use((req, res, next) => {
  if (
    req.path === '/api/v1/admin/players/photo' ||
    req.path === '/api/v1/admin/players/import'
  ) {
    return next();
  }
  return express.json({ limit: '16kb' })(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '16kb' }));

if (env.nodeEnv === 'production') {
  app.use(morgan('combined'));
} else if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/v1/health', async (req, res) => {
  try {
    await checkDatabaseConnection();
    res.status(200).json({
      success: true,
      message: 'Auction Arena 11 API is running',
      data: {
        status: 'OK',
        database: 'connected',
        ...(env.nodeEnv !== 'production' ? { environment: env.nodeEnv } : {}),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('Database health check failed:', err.message);
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable',
      error: {
        code: 'DATABASE_UNAVAILABLE',
        details: [],
      },
      data: {
        status: 'DEGRADED',
        database: 'disconnected',
        ...(env.nodeEnv !== 'production' ? { environment: env.nodeEnv } : {}),
        timestamp: new Date().toISOString(),
      },
    });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/rooms', roomsRoutes);
app.use('/api/v1/auction', auctionRoutes);
app.use('/api/v1/squad', squadRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
