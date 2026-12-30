import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function parseDurationToMs(raw, fallbackMs = DEFAULT_REFRESH_TTL_MS) {
  if (typeof raw !== 'string') return fallbackMs;
  const match = raw.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * multipliers[unit];
}

function normalizeOriginUrl(raw) {
  return String(raw || '').trim().replace(/\/+$/, '');
}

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

// Fail safe to 'production' when NODE_ENV is unset so missing env vars never weaken prod security.
const nodeEnv = process.env.NODE_ENV || 'production';
const jwtRefreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

const validSameSite = new Set(['lax', 'strict', 'none']);
const rawSameSite = String(process.env.COOKIE_SAME_SITE || 'lax').trim().toLowerCase();
const cookieSameSite = validSameSite.has(rawSameSite) ? rawSameSite : 'lax';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, nodeEnv),
  cookieSameSite,
  clientUrl: normalizeOriginUrl(process.env.CLIENT_URL || 'http://localhost:5173'),
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn,
  refreshTtlMs: parseDurationToMs(jwtRefreshExpiresIn, DEFAULT_REFRESH_TTL_MS),
  geminiApiKey: String(process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: String(process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  groqApiKey: String(process.env.GROQ_API_KEY || '').trim(),
  groqModel: String(process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
  aiEvaluationTimeoutMs: Math.min(
    Math.max(Number(process.env.AI_EVALUATION_TIMEOUT_MS) || 30_000, 5_000),
    90_000
  ),
};

const VALID_DURATION_REGEX = /^\d+\s*[smhd]$/i;

export function validateStartupEnv() {
  const issues = [];
  if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
    issues.push('PORT must be an integer between 1 and 65535.');
  }
  if (!env.databaseUrl) {
    issues.push('DATABASE_URL is required.');
  }
  if (!env.jwtAccessSecret) {
    issues.push('JWT_ACCESS_SECRET is required.');
  }
  if (!env.jwtRefreshSecret) {
    issues.push('JWT_REFRESH_SECRET is required.');
  }
  if (env.jwtAccessSecret && env.jwtRefreshSecret && env.jwtAccessSecret === env.jwtRefreshSecret) {
    issues.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values.');
  }
  if (env.nodeEnv === 'production') {
    if (env.jwtAccessSecret && env.jwtAccessSecret.length < 16) {
      issues.push('JWT_ACCESS_SECRET must be at least 16 characters in production.');
    }
    if (env.jwtRefreshSecret && env.jwtRefreshSecret.length < 16) {
      issues.push('JWT_REFRESH_SECRET must be at least 16 characters in production.');
    }
  }
  if (!VALID_DURATION_REGEX.test(String(env.jwtAccessExpiresIn))) {
    issues.push('JWT_ACCESS_EXPIRES_IN must be a duration like "15m", "1h", or "7d".');
  }
  if (!VALID_DURATION_REGEX.test(String(env.jwtRefreshExpiresIn))) {
    issues.push('JWT_REFRESH_EXPIRES_IN must be a duration like "15m", "1h", or "7d".');
  }
  if (env.cookieSameSite === 'none' && env.nodeEnv !== 'production') {
    issues.push('COOKIE_SAME_SITE=none requires NODE_ENV=production (HTTPS secure cookies).');
  }
  if (issues.length > 0) {
    throw new Error(`Invalid environment configuration:\n - ${issues.join('\n - ')}`);
  }
}

const OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const DEV_LAN_ORIGIN_REGEX = new RegExp(
  `^http://(?:localhost|127\\.0\\.0\\.1|10\\.${OCTET}\\.${OCTET}\\.${OCTET}|192\\.168\\.${OCTET}\\.${OCTET}|172\\.(?:1[6-9]|2\\d|3[0-1])\\.${OCTET}\\.${OCTET}):(?:5173|4173)$`
);

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = normalizeOriginUrl(origin);
  if (normalized === env.clientUrl) return true;
  if (env.nodeEnv === 'development' && DEV_LAN_ORIGIN_REGEX.test(normalized)) {
    return true;
  }
  return false;
}
