import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';

export function getUtcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function normalizePagePath(rawPath) {
  if (typeof rawPath !== 'string') return null;
  const clean = rawPath.split('?')[0].split('#')[0].trim();
  if (!clean.startsWith('/')) return null;
  if (clean.startsWith('/admin')) return null; // Don't inflate public traffic with admin panel usage
  if (/^\/rooms\/[^/]+\/playing-xi$/i.test(clean)) return '/rooms/:code/playing-xi';
  if (/^\/rooms\/[^/]+\/finalized$/i.test(clean)) return '/rooms/:code/finalized';
  if (/^\/rooms\/[^/]+\/evaluating$/i.test(clean)) return '/rooms/:code/evaluating';
  if (/^\/rooms\/[^/]+\/auction$/i.test(clean)) return '/rooms/:code/auction';
  if (/^\/rooms\/[^/]+\/participant$/i.test(clean)) return '/rooms/:code/participant';
  if (/^\/rooms\/[^/]+$/i.test(clean)) return '/rooms/:code';
  if (clean === '/privacy') return '/privacy-policy';
  if (clean === '/terms') return '/terms-and-conditions';
  if (clean === '/register') return '/signup';
  return clean.slice(0, 120);
}

const ALLOWED_COUNTER_FIELDS = new Set([
  'pageViews',
  'uniqueVisitors',
  'newAccounts',
  'dauCount',
  'roomsCreated',
  'auctionsStarted',
  'auctionsCompleted',
  'auctionsAbandoned',
  'bidsPlaced',
  'lotsSold',
  'lotsUnsold',
  'lotsSkipped',
  'xisLocked',
  'xisForfeited',
  'aiEvalCompleted',
  'aiGeminiCount',
  'aiGroqCount',
  'aiFallbackCount',
  'roomSize2',
  'roomSize3',
  'roomSize4',
  'roomSize5',
  'roomSize6Plus',
]);

export async function incrementDailyMetrics(fields = {}, date = new Date()) {
  try {
    const key = getUtcDateKey(date);
    const dataCreate = { date: key };
    const dataUpdate = {};
    let hasField = false;

    for (const [field, amount] of Object.entries(fields)) {
      if (!ALLOWED_COUNTER_FIELDS.has(field)) continue;
      const n = Math.trunc(Number(amount));
      if (!Number.isFinite(n) || n <= 0) continue;
      dataCreate[field] = n;
      dataUpdate[field] = { increment: n };
      hasField = true;
    }

    if (!hasField) return;
    await prisma.dailyMetric.upsert({
      where: { date: key },
      create: dataCreate,
      update: dataUpdate,
    });
  } catch (err) {
    console.warn('[analytics] incrementDailyMetrics failed:', err.message);
  }
}

export async function recordRoomSize(teamCount, date = new Date()) {
  const n = Math.trunc(Number(teamCount));
  if (!Number.isFinite(n) || n < 2) return;
  const field =
    n === 2
      ? 'roomSize2'
      : n === 3
        ? 'roomSize3'
        : n === 4
          ? 'roomSize4'
          : n === 5
            ? 'roomSize5'
            : 'roomSize6Plus';
  await incrementDailyMetrics({ [field]: 1 }, date);
}

export async function recordAuctionCompleted({ startedAt, completedAt = new Date() }) {
  try {
    const key = getUtcDateKey(completedAt);
    let durationSec = 0;
    if (startedAt) {
      const startMs = startedAt instanceof Date ? startedAt.getTime() : new Date(startedAt).getTime();
      if (Number.isFinite(startMs) && completedAt.getTime() >= startMs) {
        durationSec = Math.min(24 * 3600, Math.round((completedAt.getTime() - startMs) / 1000));
      }
    }
    const createData = {
      date: key,
      auctionsCompleted: 1,
      ...(durationSec > 0
        ? { totalAuctionDurationSec: BigInt(durationSec), auctionDurationSamples: 1 }
        : {}),
    };
    const updateData = {
      auctionsCompleted: { increment: 1 },
      ...(durationSec > 0
        ? {
            totalAuctionDurationSec: { increment: BigInt(durationSec) },
            auctionDurationSamples: { increment: 1 },
          }
        : {}),
    };
    await prisma.dailyMetric.upsert({
      where: { date: key },
      create: createData,
      update: updateData,
    });
  } catch (err) {
    console.warn('[analytics] recordAuctionCompleted failed:', err.message);
  }
}

export async function recordPageView({ path, visitorToken, ip, userAgent }) {
  const normalizedPath = normalizePagePath(path);
  if (!normalizedPath) return false;
  try {
    const dateKey = getUtcDateKey();
    const dailySalt = env.jwtAccessSecret || 'aa11-analytics-salt';
    const rawVisitor =
      typeof visitorToken === 'string' && visitorToken.trim().length >= 8
        ? visitorToken.trim().slice(0, 64)
        : `${ip || 'unknown'}|${String(userAgent || '').slice(0, 120)}`;
    const visitorHash = crypto
      .createHash('sha256')
      .update(`${dateKey}:${rawVisitor}:${dailySalt}`)
      .digest('hex');

    await prisma.dailyPageView.upsert({
      where: { date_path: { date: dateKey, path: normalizedPath } },
      create: { date: dateKey, path: normalizedPath, views: 1 },
      update: { views: { increment: 1 } },
    });

    const inserted = await prisma.dailyVisitor.createMany({
      data: [{ date: dateKey, visitorHash }],
      skipDuplicates: true,
    });

    await incrementDailyMetrics({
      pageViews: 1,
      ...(inserted.count > 0 ? { uniqueVisitors: 1 } : {}),
    });
    return true;
  } catch (err) {
    console.warn('[analytics] recordPageView failed:', err.message);
    return false;
  }
}

export async function recordDailyActiveUser(userId, date = new Date()) {
  if (!userId) return;
  try {
    const dateKey = getUtcDateKey(date);
    const inserted = await prisma.dailyActiveUser.createMany({
      data: [{ date: dateKey, userId }],
      skipDuplicates: true,
    });
    if (inserted.count > 0) {
      await incrementDailyMetrics({ dauCount: 1 }, date);
    }
  } catch (err) {
    console.warn('[analytics] recordDailyActiveUser failed:', err.message);
  }
}

export async function recordAiCallLog({
  provider,
  model = null,
  status,
  latencyMs = 0,
  teamCount = 0,
  errorMessage = null,
}) {
  try {
    await prisma.aiCallLog.create({
      data: {
        provider: String(provider || 'unknown').slice(0, 32),
        model: model ? String(model).slice(0, 100) : null,
        status: String(status || 'SUCCESS').slice(0, 16),
        latencyMs: Math.max(0, Math.round(Number(latencyMs) || 0)),
        teamCount: Math.max(0, Math.round(Number(teamCount) || 0)),
        errorMessage: errorMessage ? String(errorMessage).slice(0, 500) : null,
      },
    });
  } catch (err) {
    console.warn('[analytics] recordAiCallLog failed:', err.message);
  }
}
