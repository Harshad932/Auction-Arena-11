import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../config/prisma.js';
import { getRedisClient } from '../../config/redis.js';
import { disconnectUserSockets, emitToRoom, getIO } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { acquireRoomLock } from '../../utils/roomLock.js';
import { formatUserFullName } from '../../utils/userName.js';
import {
  getLastSweeperRun,
  getRecentSystemLogs,
  getServerStartedAt,
  getUptimeSeconds,
} from '../../utils/systemTelemetry.js';
import { clearAuctionTimer } from '../auction/auction.scheduler.js';
import {
  advanceRoomPhase,
  clearHostVoteTimer,
  removeLiveParticipant,
} from '../auction/auction.service.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  ROOM_CLEANUP_GRACE_MS,
} from '../rooms/rooms.constants.js';
import { isUuid } from '../rooms/rooms.validation.js';
import { getUtcDateKey, incrementDailyMetrics } from '../analytics/analytics.service.js';
import {
  PLAYER_CATEGORIES,
  PLAYER_ROLES,
  normalizePlayerName,
  parsePagination,
  slugifyFilename,
  validatePlayerPayload,
} from './admin.validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_ROOT = path.resolve(__dirname, '../../../uploads');
export const PLAYER_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'players');

function serializeAdminPlayer(p) {
  return {
    id: p.id,
    fullName: p.fullName,
    nationality: p.nationality,
    dateOfBirth: p.dateOfBirth ? p.dateOfBirth.toISOString().slice(0, 10) : null,
    primaryRole: p.primaryRole,
    secondaryRole: p.secondaryRole,
    battingStyle: p.battingStyle,
    bowlingStyle: p.bowlingStyle,
    category: p.category,
    basePrice: p.basePrice.toString(),
    basePriceCrores: Number(p.basePrice) / 10_000_000,
    emerging: p.emerging,
    uncapped: p.uncapped,
    photographKey: p.photographKey,
    isActive: p.isActive,
    isFixed: p.isFixed,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function getDateKeysBack(days) {
  const keys = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    keys.push(getUtcDateKey(d));
  }
  return keys;
}

function sumMetricRows(rows) {
  const acc = {
    pageViews: 0,
    uniqueVisitors: 0,
    newAccounts: 0,
    roomsCreated: 0,
    auctionsStarted: 0,
    auctionsCompleted: 0,
    auctionsAbandoned: 0,
    bidsPlaced: 0,
    lotsSold: 0,
    lotsUnsold: 0,
    lotsSkipped: 0,
    xisLocked: 0,
    xisForfeited: 0,
    aiEvalCompleted: 0,
    aiGeminiCount: 0,
    aiGroqCount: 0,
    aiFallbackCount: 0,
    totalAuctionDurationSec: 0,
    auctionDurationSamples: 0,
    roomSize2: 0,
    roomSize3: 0,
    roomSize4: 0,
    roomSize5: 0,
    roomSize6Plus: 0,
  };
  for (const r of rows) {
    acc.pageViews += r.pageViews || 0;
    acc.uniqueVisitors += r.uniqueVisitors || 0;
    acc.newAccounts += r.newAccounts || 0;
    acc.roomsCreated += r.roomsCreated || 0;
    acc.auctionsStarted += r.auctionsStarted || 0;
    acc.auctionsCompleted += r.auctionsCompleted || 0;
    acc.auctionsAbandoned += r.auctionsAbandoned || 0;
    acc.bidsPlaced += r.bidsPlaced || 0;
    acc.lotsSold += r.lotsSold || 0;
    acc.lotsUnsold += r.lotsUnsold || 0;
    acc.lotsSkipped += r.lotsSkipped || 0;
    acc.xisLocked += r.xisLocked || 0;
    acc.xisForfeited += r.xisForfeited || 0;
    acc.aiEvalCompleted += r.aiEvalCompleted || 0;
    acc.aiGeminiCount += r.aiGeminiCount || 0;
    acc.aiGroqCount += r.aiGroqCount || 0;
    acc.aiFallbackCount += r.aiFallbackCount || 0;
    acc.totalAuctionDurationSec += Number(r.totalAuctionDurationSec || 0n);
    acc.auctionDurationSamples += r.auctionDurationSamples || 0;
    acc.roomSize2 += r.roomSize2 || 0;
    acc.roomSize3 += r.roomSize3 || 0;
    acc.roomSize4 += r.roomSize4 || 0;
    acc.roomSize5 += r.roomSize5 || 0;
    acc.roomSize6Plus += r.roomSize6Plus || 0;
  }
  return acc;
}

async function getLiveSocketStats() {
  const io = getIO();
  if (!io) {
    return {
      totalSockets: 0,
      uniqueUsersOnline: 0,
      roomSocketsCount: 0,
    };
  }
  try {
    const sockets = await io.fetchSockets();
    const userIds = new Set();
    let roomSocketsCount = 0;
    for (const s of sockets) {
      if (s.data?.userId) userIds.add(s.data.userId);
      if (s.data?.activeRoomId) roomSocketsCount += 1;
    }
    return {
      totalSockets: sockets.length,
      uniqueUsersOnline: userIds.size,
      roomSocketsCount,
    };
  } catch {
    return {
      totalSockets: 0,
      uniqueUsersOnline: 0,
      roomSocketsCount: 0,
    };
  }
}

export async function getAnalyticsOverview(rawDays = 30) {
  const days = Math.min(90, Math.max(7, Number.parseInt(rawDays, 10) || 30));
  const todayKey = getUtcDateKey();
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayKey = getUtcDateKey(yesterday);
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM
  const keys7 = getDateKeysBack(7);
  const keys30 = getDateKeysBack(30);
  const keysTrend = getDateKeysBack(days);

  const [
    liveSockets,
    activeRooms,
    totalUsers,
    totalPlayersActive,
    totalPlayersAll,
    allMetrics,
    topPagesRows,
    dauRows7,
    dauRows30,
  ] = await Promise.all([
    getLiveSocketStats(),
    prisma.room.findMany({
      where: {
        status: { in: ['WAITING', 'READY', 'LIVE', 'PAUSED', 'COMPLETED', 'EVALUATING'] },
      },
      select: {
        id: true,
        status: true,
        participants: {
          where: {
            status: { in: ACTIVE_PARTICIPANT_STATUSES },
            leftPostAuctionAt: null,
          },
          select: { userId: true },
        },
      },
    }),
    prisma.user.count(),
    prisma.player.count({ where: { isActive: true } }),
    prisma.player.count(),
    prisma.dailyMetric.findMany({ orderBy: { date: 'asc' } }),
    prisma.dailyPageView.groupBy({
      by: ['path'],
      where: { date: { gte: keys30[0] } },
      _sum: { views: true },
      orderBy: { _sum: { views: 'desc' } },
      take: 10,
    }),
    prisma.dailyActiveUser.findMany({
      where: { date: { gte: keys7[0] } },
      select: { userId: true },
      distinct: ['userId'],
    }),
    prisma.dailyActiveUser.findMany({
      where: { date: { gte: keys30[0] } },
      select: { userId: true },
      distinct: ['userId'],
    }),
  ]);

  const byStatus = {
    WAITING: 0,
    READY: 0,
    LIVE: 0,
    PAUSED: 0,
    COMPLETED: 0,
    EVALUATING: 0,
  };
  let usersInLobby = 0;
  let usersInLiveAuction = 0;
  let usersInPlayingXi = 0;
  let usersInEvaluating = 0;
  let liveRoomParticipantSum = 0;
  let liveRoomCount = 0;

  for (const room of activeRooms) {
    byStatus[room.status] = (byStatus[room.status] || 0) + 1;
    const count = room.participants.length;
    if (room.status === 'WAITING' || room.status === 'READY') usersInLobby += count;
    else if (room.status === 'LIVE' || room.status === 'PAUSED') {
      usersInLiveAuction += count;
      liveRoomParticipantSum += count;
      liveRoomCount += 1;
    } else if (room.status === 'COMPLETED') usersInPlayingXi += count;
    else if (room.status === 'EVALUATING') usersInEvaluating += count;
  }

  const metricByDate = new Map(allMetrics.map((m) => [m.date, m]));
  const todayMetric = metricByDate.get(todayKey) || sumMetricRows([]);
  const yesterdayMetric = metricByDate.get(yesterdayKey) || sumMetricRows([]);
  const weekMetrics = sumMetricRows(allMetrics.filter((m) => m.date >= keys7[0]));
  const month30Metrics = sumMetricRows(allMetrics.filter((m) => m.date >= keys30[0]));
  const thisMonthMetrics = sumMetricRows(allMetrics.filter((m) => m.date.startsWith(monthPrefix)));
  const allTimeMetrics = sumMetricRows(allMetrics);

  const avgAuctionDurationSec =
    allTimeMetrics.auctionDurationSamples > 0
      ? Math.round(allTimeMetrics.totalAuctionDurationSec / allTimeMetrics.auctionDurationSamples)
      : 0;

  const dauToday = todayMetric.dauCount || 0;
  const wau = dauRows7.length;
  const mau = dauRows30.length;

  const trend = keysTrend.map((date) => {
    const m = metricByDate.get(date);
    return {
      date,
      pageViews: m?.pageViews || 0,
      uniqueVisitors: m?.uniqueVisitors || 0,
      newAccounts: m?.newAccounts || 0,
      dau: m?.dauCount || 0,
      roomsCreated: m?.roomsCreated || 0,
      auctionsStarted: m?.auctionsStarted || 0,
      auctionsCompleted: m?.auctionsCompleted || 0,
      bidsPlaced: m?.bidsPlaced || 0,
    };
  });

  const funnelBase = Math.max(allTimeMetrics.uniqueVisitors, totalUsers, 1);
  const funnel = [
    { label: 'Visited Site (Unique)', count: allTimeMetrics.uniqueVisitors, pct: Math.round((allTimeMetrics.uniqueVisitors / funnelBase) * 100) },
    { label: 'Accounts Created', count: totalUsers, pct: Math.round((totalUsers / funnelBase) * 100) },
    { label: 'Rooms Created', count: allTimeMetrics.roomsCreated, pct: Math.round((allTimeMetrics.roomsCreated / funnelBase) * 100) },
    { label: 'Auctions Started', count: allTimeMetrics.auctionsStarted, pct: Math.round((allTimeMetrics.auctionsStarted / funnelBase) * 100) },
    { label: 'Auctions Completed', count: allTimeMetrics.auctionsCompleted, pct: Math.round((allTimeMetrics.auctionsCompleted / funnelBase) * 100) },
    { label: 'AI Results Generated', count: allTimeMetrics.aiEvalCompleted, pct: Math.round((allTimeMetrics.aiEvalCompleted / funnelBase) * 100) },
  ];

  return {
    live: {
      totalSockets: liveSockets.totalSockets,
      uniqueUsersOnline: liveSockets.uniqueUsersOnline,
      usersInRooms: {
        lobby: usersInLobby,
        liveAuction: usersInLiveAuction,
        playingXi: usersInPlayingXi,
        evaluating: usersInEvaluating,
        total: usersInLobby + usersInLiveAuction + usersInPlayingXi + usersInEvaluating,
      },
      activeRoomsTotal: activeRooms.length,
      roomsByStatus: byStatus,
      avgPlayersPerLiveRoom:
        liveRoomCount > 0 ? Number((liveRoomParticipantSum / liveRoomCount).toFixed(1)) : 0,
    },
    traffic: {
      pageViews: {
        today: todayMetric.pageViews || 0,
        yesterday: yesterdayMetric.pageViews || 0,
        last7Days: weekMetrics.pageViews,
        last30Days: month30Metrics.pageViews,
        thisMonth: thisMonthMetrics.pageViews,
        allTime: allTimeMetrics.pageViews,
      },
      uniqueVisitors: {
        today: todayMetric.uniqueVisitors || 0,
        yesterday: yesterdayMetric.uniqueVisitors || 0,
        last7Days: weekMetrics.uniqueVisitors,
        last30Days: month30Metrics.uniqueVisitors,
        thisMonth: thisMonthMetrics.uniqueVisitors,
        allTime: allTimeMetrics.uniqueVisitors,
      },
      newAccounts: {
        today: todayMetric.newAccounts || 0,
        last7Days: weekMetrics.newAccounts,
        last30Days: month30Metrics.newAccounts,
        thisMonth: thisMonthMetrics.newAccounts,
        allTime: allTimeMetrics.newAccounts,
        totalRegisteredUsers: totalUsers,
      },
      activeAccounts: {
        dau: dauToday,
        wau,
        mau,
      },
      topPages: topPagesRows.map((row) => ({
        path: row.path,
        views: row._sum.views || 0,
      })),
    },
    gameplay: {
      roomsCreated: {
        today: todayMetric.roomsCreated || 0,
        thisMonth: thisMonthMetrics.roomsCreated,
        allTime: allTimeMetrics.roomsCreated,
      },
      roomSizeDistribution: [
        { label: '2 Teams', count: allTimeMetrics.roomSize2 },
        { label: '3 Teams', count: allTimeMetrics.roomSize3 },
        { label: '4 Teams', count: allTimeMetrics.roomSize4 },
        { label: '5 Teams', count: allTimeMetrics.roomSize5 },
        { label: '6+ Teams', count: allTimeMetrics.roomSize6Plus },
      ],
      auctionsStarted: allTimeMetrics.auctionsStarted,
      auctionsCompleted: allTimeMetrics.auctionsCompleted,
      auctionsAbandoned: allTimeMetrics.auctionsAbandoned,
      avgAuctionDurationSec,
      bidsPlaced: {
        today: todayMetric.bidsPlaced || 0,
        thisMonth: thisMonthMetrics.bidsPlaced,
        allTime: allTimeMetrics.bidsPlaced,
      },
      lots: {
        sold: allTimeMetrics.lotsSold,
        unsold: allTimeMetrics.lotsUnsold,
        skipped: allTimeMetrics.lotsSkipped,
      },
      playingXis: {
        locked: allTimeMetrics.xisLocked,
        forfeited: allTimeMetrics.xisForfeited,
      },
      aiEvaluations: {
        completed: allTimeMetrics.aiEvalCompleted,
        gemini: allTimeMetrics.aiGeminiCount,
        groq: allTimeMetrics.aiGroqCount,
        fallback: allTimeMetrics.aiFallbackCount,
      },
      playerPool: {
        active: totalPlayersActive,
        total: totalPlayersAll,
      },
    },
    funnel,
    trend,
  };
}

export async function listUsers(query) {
  const { page, limit, skip } = parsePagination(query, 25, 100);
  const search = String(query?.search || '').trim();
  const status = String(query?.status || '').trim().toUpperCase();

  const where = {};
  if (status === 'ACTIVE' || status === 'SUSPENDED') {
    where.accountStatus = status;
  }
  if (search) {
    where.OR = [
      { username: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        accountStatus: true,
        role: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      fullName: formatUserFullName(u, u.username),
      accountStatus: u.accountStatus,
      role: u.role,
      createdAt: u.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function updateUserStatus(adminUserId, targetUserId, nextStatus) {
  if (!isUuid(targetUserId)) {
    throw new AppError(400, 'Invalid user ID.', 'VALIDATION_ERROR');
  }
  const normalized = String(nextStatus || '').trim().toUpperCase();
  if (normalized !== 'ACTIVE' && normalized !== 'SUSPENDED') {
    throw new AppError(400, 'Status must be ACTIVE or SUSPENDED.', 'VALIDATION_ERROR');
  }
  if (targetUserId === adminUserId && normalized === 'SUSPENDED') {
    throw new AppError(400, 'You cannot suspend your own admin account.', 'CANNOT_SELF_SUSPEND');
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, username: true, accountStatus: true },
  });
  if (!target) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }
  if (target.role === 'ADMIN' && normalized === 'SUSPENDED') {
    throw new AppError(400, 'Admin accounts cannot be suspended from the panel.', 'CANNOT_SUSPEND_ADMIN');
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: targetUserId },
      data: {
        accountStatus: normalized,
        ...(normalized === 'SUSPENDED' ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        accountStatus: true,
        role: true,
        createdAt: true,
      },
    });

    if (normalized === 'SUSPENDED') {
      await tx.refreshSession.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    return user;
  });

  if (normalized === 'SUSPENDED') {
    disconnectUserSockets(targetUserId);
  }

  return {
    id: updated.id,
    username: updated.username,
    email: updated.email,
    firstName: updated.firstName,
    lastName: updated.lastName,
    fullName: formatUserFullName(updated, updated.username),
    accountStatus: updated.accountStatus,
    role: updated.role,
    createdAt: updated.createdAt,
  };
}

export async function listAdminPlayers(query) {
  const { page, limit, skip } = parsePagination(query, 30, 100);
  const search = String(query?.search || '').trim();
  const category = String(query?.category || '').trim().toUpperCase();
  const role = String(query?.primaryRole || '').trim().toUpperCase();
  const nationality = String(query?.nationality || '').trim();
  const isActiveParam = String(query?.isActive || '').trim().toLowerCase();
  const isFixedParam = String(query?.isFixed || '').trim().toLowerCase();

  const where = {};
  if (search) {
    where.fullName = { contains: search, mode: 'insensitive' };
  }
  if (category && PLAYER_CATEGORIES.has(category)) {
    where.category = category;
  }
  if (role && PLAYER_ROLES.has(role)) {
    where.primaryRole = role;
  }
  if (nationality) {
    if (nationality.toLowerCase() === '__indian__') {
      where.nationality = { in: ['India', 'Indian'] };
    } else if (nationality.toLowerCase() === '__overseas__') {
      where.nationality = { notIn: ['India', 'Indian'] };
    } else {
      where.nationality = { equals: nationality, mode: 'insensitive' };
    }
  }
  if (isActiveParam === 'true') where.isActive = true;
  if (isActiveParam === 'false') where.isActive = false;
  if (isFixedParam === 'true') where.isFixed = true;
  if (isFixedParam === 'false') where.isFixed = false;

  const [total, players, nationalitiesRaw] = await Promise.all([
    prisma.player.count({ where }),
    prisma.player.findMany({
      where,
      orderBy: [{ category: 'asc' }, { fullName: 'asc' }],
      skip,
      take: limit,
    }),
    prisma.player.findMany({
      select: { nationality: true },
      distinct: ['nationality'],
      orderBy: { nationality: 'asc' },
    }),
  ]);

  return {
    items: players.map(serializeAdminPlayer),
    nationalities: nationalitiesRaw.map((n) => n.nationality).filter(Boolean),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createAdminPlayer(body) {
  const data = validatePlayerPayload(body, { partial: false });
  const existing = await prisma.player.findMany({
    select: { id: true, fullName: true },
  });
  const norm = normalizePlayerName(data.fullName);
  if (existing.some((p) => normalizePlayerName(p.fullName) === norm)) {
    throw new AppError(409, `Player "${data.fullName}" already exists.`, 'DUPLICATE_PLAYER');
  }
  const created = await prisma.player.create({ data });
  return serializeAdminPlayer(created);
}

export async function updateAdminPlayer(playerId, body) {
  if (!isUuid(playerId)) {
    throw new AppError(400, 'Invalid player ID.', 'VALIDATION_ERROR');
  }
  const existing = await prisma.player.findUnique({ where: { id: playerId } });
  if (!existing) {
    throw new AppError(404, 'Player not found.', 'NOT_FOUND');
  }
  const data = validatePlayerPayload(body, { partial: true });
  const updated = await prisma.player.update({
    where: { id: playerId },
    data,
  });
  return serializeAdminPlayer(updated);
}

export async function toggleAdminPlayerActive(playerId, isActive) {
  if (!isUuid(playerId)) {
    throw new AppError(400, 'Invalid player ID.', 'VALIDATION_ERROR');
  }
  if (typeof isActive !== 'boolean') {
    throw new AppError(400, 'isActive must be a boolean.', 'VALIDATION_ERROR');
  }
  const updated = await prisma.player.update({
    where: { id: playerId },
    data: { isActive },
  });
  return serializeAdminPlayer(updated);
}

function detectImageExtension(buffer) {
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  return null;
}

export async function uploadPlayerPhoto({ playerName, dataUrl }) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new AppError(400, 'Please upload a valid PNG, JPEG, or WebP image.', 'INVALID_IMAGE');
  }
  const match = dataUrl.match(/^data:image\/(webp|png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new AppError(400, 'Only PNG, JPEG, or WebP base64 images are supported.', 'INVALID_IMAGE');
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new AppError(400, 'Image size must be between 1 byte and 5 MB.', 'INVALID_IMAGE_SIZE');
  }
  const ext = detectImageExtension(buffer);
  if (!ext) {
    throw new AppError(400, 'Uploaded file content is not a valid PNG, JPEG, or WebP image.', 'INVALID_IMAGE');
  }
  fs.mkdirSync(PLAYER_UPLOADS_DIR, { recursive: true });
  const slug = slugifyFilename(playerName);
  const suffix = crypto.randomBytes(4).toString('hex');
  const fileName = `${slug}-${suffix}.${ext}`;
  const fullPath = path.join(PLAYER_UPLOADS_DIR, fileName);
  fs.writeFileSync(fullPath, buffer);
  const photographKey = `uploads/players/${fileName}`;
  return {
    photographKey,
    previewUrl: `/${photographKey}`,
    sizeBytes: buffer.length,
  };
}

export async function bulkImportPlayers({ records, duplicateMode = 'skip', dryRun = false }) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new AppError(400, 'Provide a non-empty array of player records.', 'VALIDATION_ERROR');
  }
  if (records.length > 500) {
    throw new AppError(400, 'Maximum 500 players per import batch.', 'VALIDATION_ERROR');
  }
  const mode = duplicateMode === 'update' ? 'update' : 'skip';
  const existing = await prisma.player.findMany({
    select: { id: true, fullName: true },
  });
  const byNormName = new Map(existing.map((p) => [normalizePlayerName(p.fullName), p]));
  const seenBatchNames = new Set();

  const summary = {
    totalReceived: records.length,
    dryRun: Boolean(dryRun),
    duplicateMode: mode,
    created: 0,
    updated: 0,
    skippedDuplicates: 0,
    duplicateNames: [],
    errors: [],
  };

  for (let i = 0; i < records.length; i += 1) {
    const raw = records[i];
    try {
      const data = validatePlayerPayload(raw, { partial: false });
      const norm = normalizePlayerName(data.fullName);
      if (seenBatchNames.has(norm)) {
        summary.skippedDuplicates += 1;
        summary.duplicateNames.push({ row: i + 1, fullName: data.fullName, reason: 'Duplicate inside upload batch' });
        continue;
      }
      seenBatchNames.add(norm);

      const match = byNormName.get(norm);
      if (match) {
        summary.duplicateNames.push({ row: i + 1, fullName: data.fullName, reason: 'Already exists in database' });
        if (mode === 'update') {
          if (!dryRun) {
            await prisma.player.update({
              where: { id: match.id },
              data,
            });
          }
          summary.updated += 1;
        } else {
          summary.skippedDuplicates += 1;
        }
        continue;
      }

      if (!dryRun) {
        const created = await prisma.player.create({ data });
        byNormName.set(norm, { id: created.id, fullName: created.fullName });
      }
      summary.created += 1;
    } catch (err) {
      summary.errors.push({
        row: i + 1,
        fullName: raw?.fullName || '(missing)',
        message: err.message,
      });
    }
  }

  return summary;
}

export async function listActiveRoomsForAdmin() {
  const rooms = await prisma.room.findMany({
    where: {
      status: { in: ['WAITING', 'READY', 'LIVE', 'PAUSED', 'COMPLETED', 'EVALUATING'] },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      host: { select: { id: true, username: true } },
      auctionSession: {
        select: {
          phase: true,
          currentCategory: true,
          isPaused: true,
          phaseEndsAt: true,
        },
      },
      participants: {
        where: { status: { in: ACTIVE_PARTICIPANT_STATUSES }, leftPostAuctionAt: null },
        orderBy: { joinOrder: 'asc' },
        select: {
          userId: true,
          status: true,
          user: { select: { username: true } },
          franchise: { select: { teamName: true, abbreviation: true } },
        },
      },
    },
  });

  const nowMs = Date.now();
  return rooms.map((r) => {
    const phaseEndsMs = r.auctionSession?.phaseEndsAt?.getTime() || null;
    const isOverdue = Boolean(
      phaseEndsMs && !r.auctionSession?.isPaused && r.auctionSession?.phase !== 'COMPLETED' && phaseEndsMs < nowMs - 5000
    );
    return {
      id: r.id,
      roomCode: r.roomCode,
      roomName: r.roomName,
      status: r.status,
      hostUserId: r.hostUserId,
      hostUsername: r.host?.username || '—',
      activeCount: r.participants.length,
      phase: r.auctionSession?.phase || null,
      currentCategory: r.auctionSession?.currentCategory || null,
      isPaused: Boolean(r.auctionSession?.isPaused),
      phaseEndsAt: r.auctionSession?.phaseEndsAt || null,
      isOverdue,
      participants: r.participants.map((p) => ({
        userId: p.userId,
        username: p.user.username,
        status: p.status,
        teamName: p.franchise?.teamName || null,
        abbreviation: p.franchise?.abbreviation || null,
        isHost: p.userId === r.hostUserId,
      })),
      createdAt: r.createdAt,
    };
  });
}

export async function forceCloseRoomAsAdmin(roomId) {
  if (!isUuid(roomId)) {
    throw new AppError(400, 'Invalid room ID.', 'VALIDATION_ERROR');
  }
  const now = new Date();
  const closed = await prisma.$transaction(async (tx) => {
    await acquireRoomLock(tx, roomId);
    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: { id: true, roomCode: true, status: true },
    });
    if (!room) {
      throw new AppError(404, 'Room not found.', 'NOT_FOUND');
    }
    if (room.status === 'CLOSED' || room.status === 'CLEANUP') {
      throw new AppError(409, 'Room is already closed.', 'INVALID_ROOM_STATE');
    }
    const wasLive = room.status === 'LIVE' || room.status === 'PAUSED';
    await tx.roomParticipant.updateMany({
      where: { roomId, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
      data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
    });
    await tx.room.update({
      where: { id: roomId },
      data: {
        status: 'CLOSED',
        completedAt: now,
        cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
      },
    });
    return { roomCode: room.roomCode, wasLive };
  });

  clearAuctionTimer(roomId);
  clearHostVoteTimer(roomId);
  emitToRoom(roomId, 'room:closed', {
    roomCode: closed.roomCode,
    reason: 'ADMIN_FORCE_CLOSE',
  });
  if (closed.wasLive) {
    void incrementDailyMetrics({ auctionsAbandoned: 1 });
  }
  return { roomId, roomCode: closed.roomCode, status: 'CLOSED' };
}

export async function kickParticipantAsAdmin(roomId, targetUserId) {
  if (!isUuid(roomId) || !isUuid(targetUserId)) {
    throw new AppError(400, 'Invalid room or user ID.', 'VALIDATION_ERROR');
  }
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, roomCode: true, status: true, hostUserId: true },
  });
  if (!room) {
    throw new AppError(404, 'Room not found.', 'NOT_FOUND');
  }
  if (room.status === 'LIVE' || room.status === 'PAUSED') {
    return removeLiveParticipant(room.id, room.hostUserId, targetUserId);
  }
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await acquireRoomLock(tx, roomId);
    const updated = await tx.roomParticipant.updateMany({
      where: { roomId, userId: targetUserId, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
      data: { status: 'REMOVED', ready: false, leftPostAuctionAt: now },
    });
    if (updated.count === 0) {
      throw new AppError(404, 'Active participant not found in this room.', 'NOT_FOUND');
    }
  });
  emitToRoom(roomId, 'room:updated', { roomCode: room.roomCode, timestamp: Date.now() });
  return { ok: true, roomCode: room.roomCode, removedUserId: targetUserId };
}

export async function recoverRoomTimerAsAdmin(roomId) {
  if (!isUuid(roomId)) {
    throw new AppError(400, 'Invalid room ID.', 'VALIDATION_ERROR');
  }
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { id: true, roomCode: true, status: true },
  });
  if (!room) {
    throw new AppError(404, 'Room not found.', 'NOT_FOUND');
  }
  if (room.status !== 'LIVE') {
    throw new AppError(409, 'Only LIVE rooms can have their auction timer recovered.', 'INVALID_ROOM_STATE');
  }
  await advanceRoomPhase(roomId);
  return { ok: true, roomId, roomCode: room.roomCode };
}

export async function getAiMonitoringMetrics() {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [allLogs, recentLogs, dailyAiRows] = await Promise.all([
    prisma.aiCallLog.findMany({
      where: { createdAt: { gte: since30d } },
      select: { provider: true, status: true, latencyMs: true, createdAt: true },
    }),
    prisma.aiCallLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    prisma.dailyMetric.findMany({
      orderBy: { date: 'desc' },
      take: 30,
      select: {
        date: true,
        aiEvalCompleted: true,
        aiGeminiCount: true,
        aiGroqCount: true,
        aiFallbackCount: true,
      },
    }),
  ]);

  const providers = ['gemini', 'groq', 'fallback'];
  const providerStats = {};
  for (const p of providers) {
    providerStats[p] = {
      provider: p,
      totalCalls: 0,
      successCount: 0,
      failureCount: 0,
      fallbackCount: 0,
      avgLatencyMs: 0,
      _latencySum: 0,
    };
  }

  let callsLast24h = 0;
  let totalFailures = 0;
  let totalFallbacks = 0;
  let totalLatencySum = 0;

  for (const log of allLogs) {
    if (log.createdAt >= since24h) callsLast24h += 1;
    if (!providerStats[log.provider]) {
      providerStats[log.provider] = {
        provider: log.provider,
        totalCalls: 0,
        successCount: 0,
        failureCount: 0,
        fallbackCount: 0,
        avgLatencyMs: 0,
        _latencySum: 0,
      };
    }
    const bucket = providerStats[log.provider];
    bucket.totalCalls += 1;
    bucket._latencySum += log.latencyMs || 0;
    totalLatencySum += log.latencyMs || 0;
    if (log.status === 'SUCCESS') bucket.successCount += 1;
    else if (log.status === 'FAILED') {
      bucket.failureCount += 1;
      totalFailures += 1;
    } else if (log.status === 'FALLBACK') {
      bucket.fallbackCount += 1;
      totalFallbacks += 1;
    }
  }

  const byProvider = Object.values(providerStats).map(({ _latencySum, ...rest }) => ({
    ...rest,
    avgLatencyMs: rest.totalCalls > 0 ? Math.round(_latencySum / rest.totalCalls) : 0,
  }));

  return {
    summary: {
      totalCalls30d: allLogs.length,
      callsLast24h,
      avgLatencyMs: allLogs.length > 0 ? Math.round(totalLatencySum / allLogs.length) : 0,
      failureCount30d: totalFailures,
      fallbackCount30d: totalFallbacks,
    },
    byProvider,
    dailyBreakdown: dailyAiRows.reverse(),
    recentCalls: recentLogs,
  };
}

export async function getSystemHealth() {
  // Check PostgreSQL
  let pgStatus = 'disconnected';
  let pgLatencyMs = null;
  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    pgLatencyMs = Date.now() - start;
    pgStatus = 'connected';
  } catch {
    pgStatus = 'disconnected';
  }

  // Check Redis
  let redisStatus = 'disconnected';
  let redisLatencyMs = null;
  try {
    const redis = getRedisClient();
    const start = Date.now();
    const pong = await redis.ping();
    if (pong === 'PONG') {
      redisLatencyMs = Date.now() - start;
      redisStatus = 'connected';
    }
  } catch {
    redisStatus = 'disconnected';
  }

  const liveSockets = await getLiveSocketStats();
  const mem = process.memoryUsage();

  return {
    status: pgStatus === 'connected' ? (redisStatus === 'connected' ? 'HEALTHY' : 'DEGRADED') : 'DOWN',
    uptimeSeconds: getUptimeSeconds(),
    startedAt: getServerStartedAt().toISOString(),
    database: { status: pgStatus, latencyMs: pgLatencyMs },
    redis: { status: redisStatus, latencyMs: redisLatencyMs },
    sockets: liveSockets,
    sweeper: getLastSweeperRun(),
    memoryMb: {
      rss: Math.round(mem.rss / (1024 * 1024)),
      heapUsed: Math.round(mem.heapUsed / (1024 * 1024)),
      heapTotal: Math.round(mem.heapTotal / (1024 * 1024)),
    },
    recentLogs: getRecentSystemLogs(),
  };
}
