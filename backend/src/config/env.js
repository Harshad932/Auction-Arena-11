import dotenv from 'dotenv';

dotenv.config();

function parseTrustProxy(raw, nodeEnv) {
  if (raw === undefined || raw === '') {
    return nodeEnv === 'production' ? 1 : false;
  }
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  const asNumber = Number(raw);
  if (Number.isInteger(asNumber) && asNumber >= 0) return asNumber;
  return raw;
}

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, nodeEnv),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
};

const DEV_LAN_ORIGIN_REGEX =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):5173$/;

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (origin === env.clientUrl) return true;
  if (env.nodeEnv === 'development' && DEV_LAN_ORIGIN_REGEX.test(origin)) {
    return true;
  }
  return false;
}
