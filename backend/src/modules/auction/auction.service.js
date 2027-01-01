import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { emitToRoom, emitToUser } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { ACTIVE_PARTICIPANT_STATUSES } from '../rooms/rooms.constants.js';
import {
  incrementDailyMetrics,
  recordAuctionCompleted,
  recordRoomSize,
} from '../analytics/analytics.service.js';
import { isUuid, normalizeRoomIdentifier } from '../rooms/rooms.validation.js';
import {
  BATTING_STYLE_LABELS,
  BIDDING_DURATION_MS,
  BOWLING_STYLE_LABELS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  CATEGORY_POOL_PREVIEW_MS,
  CLOSE_VOTE_DURATION_MS,
  FIRST_INTRO_DURATION_MS,
  HAMMER_DURATION_MS,
  HOST_VOTE_COOLDOWN_MS,
  HOST_VOTE_DURATION_MS,
  INTRO_DURATION_MS,
  MAX_OVERSEAS,
  MAX_SQUAD_SIZE,
  MIN_SQUAD_FOR_RESERVE,
  PLAYING_XI_DEADLINE_MS,
  REVEAL_DURATION_MS,
  ROLE_LABELS,
  ROOM_CLEANUP_GRACE_MS,
  START_COUNTDOWN_MS,
  calculateAge,
  formatCrores,
  formatEnumLabel,
  getBidIncrementRupees,
  getCountryFlagCode,
  getPlayerStatusLabel,
  getPlayerType,
  isIndianNationality,
  rupeesToCrores,
  selectBalancedAuctionPool,
  shuffleCrypto,
  splitPlayerName,
} from './auction.constants.js';
import { clearAuctionTimer, scheduleAuctionTimer } from './auction.scheduler.js';
import { formatUserFullName } from '../../utils/userName.js';
import { acquireRoomLock } from '../../utils/roomLock.js';

const SESSION_INCLUDE = {
  room: {
    include: {
      host: {
        select: { id: true, username: true, firstName: true, lastName: true },
      },
      participants: {
        where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, firstName: true, lastName: true } },
          franchise: true,
        },
      },
    },
  },
  skipVotes: true,
  events: {
    orderBy: { createdAt: 'desc' },
    take: 10,
  },
};

export async function acquireAuctionLock(tx, roomId) {
  await acquireRoomLock(tx, roomId);
}

export async function clearCloseVoteTx(tx, roomId) {
  await tx.auctionSession.updateMany({
    where: { roomId },
    data: {
      closeVoteEndsAt: null,
      closeVoteInitiatedBy: null,
      closeVoteYesUserIds: [],
      closeVoteNoUserIds: [],
      hostVoteEndsAt: null,
      hostVoteInitiatedBy: null,
      hostVoteTargetUserId: null,
      hostVoteYesUserIds: [],
      hostVoteNoUserIds: [],
    },
  });
}

export async function clearHostVoteTx(tx, roomId) {
  await tx.auctionSession.updateMany({
    where: { roomId },
    data: {
      hostVoteEndsAt: null,
      hostVoteInitiatedBy: null,
      hostVoteTargetUserId: null,
      hostVoteYesUserIds: [],
      hostVoteNoUserIds: [],
    },
  });
}

async function lockLotForUpdate(tx, lotId) {
  if (!lotId) return null;
  const rows = await tx.$queryRaw`
    SELECT id, status FROM auction_lots WHERE id = ${lotId}::uuid FOR UPDATE
  `;
  return rows?.[0] || null;
}

async function getDbNow(tx) {
  const rows = await tx.$queryRaw`SELECT NOW() AS now`;
  return rows?.[0]?.now instanceof Date ? rows[0].now : new Date();
}

function deterministicShuffle(items, seedPrefix) {
  return [...items]
    .map((item) => ({
      item,
      sortKey: crypto
        .createHash('sha256')
        .update(`${seedPrefix}:${item.id}`)
        .digest('hex'),
    }))
    .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0))
    .map((entry) => entry.item);
}

function areAllActiveTeamsFull(activeParticipants) {
  const withFranchise = (activeParticipants || []).filter((p) => p.franchise);
  return (
    withFranchise.length > 0 &&
    withFranchise.every((p) => p.franchise.squadCount >= MAX_SQUAD_SIZE)
  );
}

async function completeAuctionTx(tx, session, roomId, now, eventMessage) {
  const xiDeadlineAt = new Date(now.getTime() + PLAYING_XI_DEADLINE_MS);

  await tx.auctionSession.update({
    where: { id: session.id },
    data: {
      phase: 'COMPLETED',
      currentLotId: null,
      currentBidAmount: null,
      highestBidderFranchiseId: null,
      highestBidderUserId: null,
      bidCount: 0,
      isPaused: false,
      pausedRemainingMs: null,
      phaseEndsAt: null,
      closeVoteEndsAt: null,
      closeVoteInitiatedBy: null,
      closeVoteYesUserIds: [],
      closeVoteNoUserIds: [],
      version: { increment: 1 },
    },
  });

  // Do NOT start the 30-min cleanup timer while players are still selecting XIs / viewing results!
  // cleanupAfter is only set once the room is CLOSED or all players have left post-auction.
  await tx.room.update({
    where: { id: roomId },
    data: {
      status: 'COMPLETED',
      completedAt: now,
      xiDeadlineAt,
      cleanupAfter: null,
    },
  });

  await addAuctionEvent(tx, session.id, eventMessage);
  void recordAuctionCompleted({ startedAt: session.createdAt, completedAt: now });
  return { phase: 'COMPLETED', phaseEndsAt: null, isPaused: false, xiDeadlineAt };
}

function hasAnyEligibleOutbidder(
  activeParticipants,
  lot,
  session,
  withdrawnSet,
  nextBidRupees
) {
  if (!lot) return false;
  return activeParticipants.some((p) => {
    const f = p.franchise;
    if (!f) return false;
    if (session.highestBidderFranchiseId === f.id) return false;
    if (withdrawnSet.has(f.id)) return false;
    const reason = computeCannotBidReason({
      session: { ...session, phase: 'BIDDING', isPaused: false, phaseEndsAt: null },
      lot,
      franchise: f,
      isWithdrawn: false,
      isLeading: false,
      nextBidRupees,
    });
    return reason === '';
  });
}

const MARQUEE_ROLE_ORDER = [
  'BATTER',
  'ALL_ROUNDER',
  'WICKETKEEPER',
  'FAST_BOWLER',
  'SPINNER',
];

/**
 * Automatically withdraws active non-leading, non-host franchises that either:
 *   1) cannot legally place the next bid (insufficient purse, squad full, or overseas limit reached), or
 *   2) have marked "Done with category" (skipVoteSet).
 * Never withdraws the current highest bidder, and never auto-withdraws the host —
 * the host always clicks Withdraw manually.
 */
async function autoWithdrawIneligibleTeamsTx(
  tx,
  session,
  lot,
  activeParticipants,
  withdrawnSet,
  nextBidRupees,
  skipVoteSet = new Set(),
  hostUserId = null
) {
  if (!lot || !lot.player) return 0;

  const toWithdraw = [];
  const ineligibleAbbrs = [];
  const doneAbbrs = [];
  for (const p of activeParticipants) {
    const f = p.franchise;
    if (!f) continue;
    if (hostUserId && p.userId === hostUserId) continue;
    if (withdrawnSet.has(f.id)) continue;
    if (session.highestBidderFranchiseId === f.id) continue;

    const reason = computeCannotBidReason({
      session: { ...session, phase: 'BIDDING', isPaused: false, phaseEndsAt: null },
      lot,
      franchise: f,
      isWithdrawn: false,
      isLeading: false,
      nextBidRupees,
    });
    if (reason) {
      toWithdraw.push({
        lotId: lot.id,
        franchiseId: f.id,
        userId: p.userId,
      });
      ineligibleAbbrs.push(f.abbreviation);
      withdrawnSet.add(f.id);
    } else if (skipVoteSet.has(f.id)) {
      toWithdraw.push({
        lotId: lot.id,
        franchiseId: f.id,
        userId: p.userId,
      });
      doneAbbrs.push(f.abbreviation);
      withdrawnSet.add(f.id);
    }
  }

  if (toWithdraw.length === 0) return 0;

  await tx.lotWithdrawal.createMany({
    data: toWithdraw,
    skipDuplicates: true,
  });

  if (ineligibleAbbrs.length > 0) {
    await addAuctionEvent(
      tx,
      session.id,
      `Auto-withdrew ${ineligibleAbbrs.join(', ')} (cannot bid)`
    );
  }
  if (doneAbbrs.length > 0) {
    await addAuctionEvent(
      tx,
      session.id,
      `Auto-withdrew ${doneAbbrs.join(', ')} (done with category)`
    );
  }

  return toWithdraw.length;
}

async function findRoomForAuction(tx, rawIdentifier) {
  const normalized = normalizeRoomIdentifier(rawIdentifier);
  if (!normalized) {
    throw new AppError(400, 'Please provide a valid room code or ID.', 'VALIDATION_ERROR');
  }
  const where = isUuid(normalized)
    ? { id: normalized }
    : { roomCode: { equals: normalized.toUpperCase(), mode: 'insensitive' } };

  const room = await tx.room.findFirst({
    where,
    include: {
      host: { select: { id: true, username: true, firstName: true, lastName: true } },
      participants: {
        where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, firstName: true, lastName: true } },
          franchise: true,
        },
      },
      auctionSession: true,
    },
  });

  if (!room) {
    throw new AppError(404, 'Auction room not found.', 'ROOM_NOT_FOUND');
  }
  return room;
}

function ensureActiveMember(room, userId) {
  const participant = room.participants.find((p) => p.userId === userId);
  if (!participant) {
    throw new AppError(403, 'You are not an active participant in this room.', 'NOT_ROOM_MEMBER');
  }
  return participant;
}

function ensureHost(room, userId) {
  if (room.hostUserId !== userId) {
    throw new AppError(403, 'Only the room host can perform this action.', 'HOST_ONLY');
  }
}

function serializePlayer(player) {
  if (!player) return null;
  const { firstName, lastName, initials } = splitPlayerName(player.fullName);
  const indian = isIndianNationality(player.nationality);
  return {
    id: player.id,
    fullName: player.fullName,
    firstName,
    lastName,
    initials,
    nationality: player.nationality,
    flagCode: getCountryFlagCode(player.nationality),
    isIndian: indian,
    isOverseas: !indian,
    playerType: getPlayerType(player.nationality),
    dateOfBirth: player.dateOfBirth instanceof Date
      ? player.dateOfBirth.toISOString().slice(0, 10)
      : player.dateOfBirth,
    age: calculateAge(player.dateOfBirth),
    primaryRole: player.primaryRole,
    primaryRoleLabel: formatEnumLabel(player.primaryRole, ROLE_LABELS),
    secondaryRole: player.secondaryRole,
    secondaryRoleLabel: formatEnumLabel(player.secondaryRole, ROLE_LABELS),
    battingStyle: player.battingStyle,
    battingStyleLabel: formatEnumLabel(player.battingStyle, BATTING_STYLE_LABELS),
    bowlingStyle: player.bowlingStyle,
    bowlingStyleLabel: formatEnumLabel(player.bowlingStyle, BOWLING_STYLE_LABELS),
    category: player.category,
    categoryLabel: CATEGORY_LABELS[player.category] || player.category,
    emerging: Boolean(player.emerging),
    uncapped: Boolean(player.uncapped),
    statusLabel: getPlayerStatusLabel(player),
    basePrice: player.basePrice.toString(),
    basePriceCrores: rupeesToCrores(player.basePrice),
    photographKey: player.photographKey || null,
  };
}

function computeCannotBidReason({
  session,
  lot,
  franchise,
  isWithdrawn,
  isLeading,
  nextBidRupees,
}) {
  if (!session || session.phase === 'COMPLETED') return 'Auction has completed.';
  if (session.isPaused) return 'Auction is paused.';
  if (session.phase !== 'BIDDING') return 'Bidding is not open yet.';
  if (session.phaseEndsAt && Date.now() >= session.phaseEndsAt.getTime()) {
    return 'Bidding timer has ended.';
  }
  if (!franchise) return 'Your franchise is not ready.';
  if (isWithdrawn) return 'You withdrew from this player.';
  if (isLeading) return 'You are already the highest bidder.';
  if (franchise.squadCount >= MAX_SQUAD_SIZE) {
    return `Your squad is full (${MAX_SQUAD_SIZE}).`;
  }
  const overseasPlayer = !isIndianNationality(lot?.player?.nationality);
  if (overseasPlayer && franchise.overseasCount >= MAX_OVERSEAS) {
    return `Overseas limit of ${MAX_OVERSEAS} reached.`;
  }
  if (franchise.remainingPurse < nextBidRupees) {
    return "You can't afford this bid.";
  }
  return '';
}

async function addAuctionEvent(tx, sessionId, message, team = null) {
  return tx.auctionEvent.create({
    data: {
      sessionId,
      message: message.slice(0, 240),
      teamAbbr: team?.abbreviation || null,
      teamColor: team?.teamColour || null,
    },
  });
}

function canAnyTeamBuyLot(activeParticipants, lot) {
  if (!lot || !lot.player) return false;
  return hasAnyEligibleOutbidder(
    activeParticipants,
    lot,
    { highestBidderFranchiseId: null },
    new Set(),
    lot.basePrice
  );
}

/**
 * Directly marks unbuyable PENDING lots (base price unaffordable, reserve rule violated,
 * squad full, or overseas limit reached for every active team) as SKIPPED so they never
 * enter the auction, INTRO screen, or 5s category pool preview.
 */
async function pruneUnbuyablePendingLotsTx(
  tx,
  sessionId,
  activeParticipants,
  now,
  category = null
) {
  const pendingLots = await tx.auctionLot.findMany({
    where: {
      sessionId,
      status: 'PENDING',
      ...(category ? { category } : {}),
    },
    orderBy: { pickOrder: 'asc' },
    include: { player: true },
  });

  if (pendingLots.length === 0) {
    return { skippedCount: 0, buyableLots: [] };
  }

  const unbuyableIds = [];
  const buyableLots = [];
  for (const lot of pendingLots) {
    if (canAnyTeamBuyLot(activeParticipants, lot)) {
      buyableLots.push(lot);
    } else {
      unbuyableIds.push(lot.id);
    }
  }

  if (unbuyableIds.length > 0) {
    await tx.auctionLot.updateMany({
      where: { id: { in: unbuyableIds } },
      data: { status: 'SKIPPED', resolvedAt: now },
    });
    void incrementDailyMetrics({ lotsSkipped: unbuyableIds.length });
    const label = category ? CATEGORY_LABELS[category] || category : 'remaining pool';
    await addAuctionEvent(
      tx,
      sessionId,
      `Skipped ${unbuyableIds.length} player(s) in ${label} — no team can afford or sign them`
    );
  }

  return { skippedCount: unbuyableIds.length, buyableLots };
}

async function pickNextPendingLot(
  tx,
  sessionId,
  fromCategoryIndex = 0,
  activeParticipants = null,
  now = new Date()
) {
  for (let idx = fromCategoryIndex; idx < CATEGORY_ORDER.length; idx += 1) {
    const category = CATEGORY_ORDER[idx];
    if (Array.isArray(activeParticipants)) {
      const { buyableLots } = await pruneUnbuyablePendingLotsTx(
        tx,
        sessionId,
        activeParticipants,
        now,
        category
      );
      if (buyableLots.length > 0) {
        return { lot: buyableLots[0], category, categoryIndex: idx };
      }
      continue;
    }

    const nextLot = await tx.auctionLot.findFirst({
      where: {
        sessionId,
        category,
        status: 'PENDING',
      },
      orderBy: { pickOrder: 'asc' },
      include: { player: true },
    });
    if (nextLot) {
      return { lot: nextLot, category, categoryIndex: idx };
    }
  }
  return null;
}

async function buildSerializedState(tx, roomId, viewerUserId) {
  const session = await tx.auctionSession.findUnique({
    where: { roomId },
    include: SESSION_INCLUDE,
  });
  if (!session) return null;

  const { room } = session;
  const activeParticipants = room.participants.filter((p) => p.franchise);

  const currentLot = session.currentLotId
    ? await tx.auctionLot.findUnique({
        where: { id: session.currentLotId },
        include: {
          player: true,
          winningFranchise: {
            include: {
              participant: {
                include: { user: { select: { id: true, username: true, firstName: true, lastName: true } } },
              },
            },
          },
          withdrawals: { select: { franchiseId: true } },
          bids: {
            where: { isCancelled: false },
            select: { franchiseId: true },
          },
        },
      })
    : null;

  const viewerParticipant = activeParticipants.find((p) => p.userId === viewerUserId) || null;
  const viewerFranchise = viewerParticipant?.franchise || null;

  const categoryRows = await tx.auctionLot.groupBy({
    by: ['category', 'status'],
    where: { sessionId: session.id },
    _count: { _all: true },
  });

  const categoryCounts = CATEGORY_ORDER.map((category) => {
    const matches = categoryRows.filter((row) => row.category === category);
    const total = matches.reduce((sum, r) => sum + r._count._all, 0);
    const pending = matches
      .filter((r) => r.status === 'PENDING' || r.status === 'ACTIVE')
      .reduce((sum, r) => sum + r._count._all, 0);
    const sold = matches
      .filter((r) => r.status === 'SOLD')
      .reduce((sum, r) => sum + r._count._all, 0);
    const unsold = matches
      .filter((r) => r.status === 'UNSOLD')
      .reduce((sum, r) => sum + r._count._all, 0);
    const skipped = matches
      .filter((r) => r.status === 'SKIPPED')
      .reduce((sum, r) => sum + r._count._all, 0);
    return {
      key: category,
      label: CATEGORY_LABELS[category],
      total,
      pending,
      sold,
      unsold,
      skipped,
    };
  });

  const withdrawnSet = new Set(currentLot?.withdrawals.map((w) => w.franchiseId) || []);
  const biddersSet = new Set(currentLot?.bids.map((b) => b.franchiseId) || []);
  const skipVoteSet = new Set(
    session.skipVotes
      .filter((v) => v.category === session.currentCategory)
      .map((v) => v.franchiseId)
  );

  // Fetch highest bidder directly from DB so a left/removed team holding the bid is still shown accurately.
  const highestBidderFranchise = session.highestBidderFranchiseId
    ? await tx.franchise.findUnique({
        where: { id: session.highestBidderFranchiseId },
        include: {
          participant: {
            include: { user: { select: { id: true, username: true, firstName: true, lastName: true } } },
          },
        },
      })
    : null;

  const currentBidRupees = session.currentBidAmount ?? null;
  const nextBidRupees = currentLot
    ? currentBidRupees !== null
      ? currentBidRupees + getBidIncrementRupees(currentBidRupees)
      : currentLot.basePrice
    : 0n;
  const incrementLakhs = currentBidRupees !== null
    ? Number(getBidIncrementRupees(currentBidRupees)) / 100000
    : 0;

  const nowMs = Date.now();
  const remainingMs = session.isPaused
    ? Math.max(0, session.pausedRemainingMs ?? 0)
    : session.phaseEndsAt
      ? Math.max(0, session.phaseEndsAt.getTime() - nowMs)
      : 0;

  const isViewerLeading = Boolean(
    viewerFranchise && session.highestBidderFranchiseId === viewerFranchise.id
  );
  const isViewerWithdrawn = Boolean(viewerFranchise && withdrawnSet.has(viewerFranchise.id));
  const cannotBidReason = computeCannotBidReason({
    session,
    lot: currentLot,
    franchise: viewerFranchise,
    isWithdrawn: isViewerWithdrawn,
    isLeading: isViewerLeading,
    nextBidRupees,
  });

  const squadRows = viewerFranchise
    ? await tx.squadPlayer.findMany({
        where: { franchiseId: viewerFranchise.id },
        orderBy: { purchasePrice: 'desc' },
        include: { player: true },
      })
    : [];

  const activeFranchiseIds = new Set(activeParticipants.map((p) => p.franchise.id));
  const skipVotesCount = [...skipVoteSet].filter((id) => activeFranchiseIds.has(id)).length;
  const activeFranchiseCount = activeParticipants.length;

  // Compute warning if skipping remaining PENDING players in this category would disqualify any team (<15).
  const categoryLotRows = await tx.auctionLot.findMany({
    where: {
      sessionId: session.id,
      category: session.currentCategory,
    },
    include: {
      player: true,
    },
  });
  const visibleCategoryLots =
    session.phase === 'POOL_PREVIEW'
      ? categoryLotRows.filter((lot) => lot.status !== 'SKIPPED')
      : categoryLotRows;
  const randomizedCategoryPool = deterministicShuffle(
    visibleCategoryLots,
    `${session.id}:${session.currentCategory}`
  ).map((lot) => ({
    lotId: lot.id,
    status: lot.status,
    isSold: lot.status === 'SOLD',
    player: serializePlayer(lot.player),
  }));

  const currentCatPendingCount = categoryLotRows.filter((l) => l.status === 'PENDING').length;
  const currentCatSkippedCount = categoryLotRows.filter((l) => l.status === 'SKIPPED').length;
  const isCategorySkipped = currentCatPendingCount === 0 && currentCatSkippedCount > 0;
  const totalPendingAll = await tx.auctionLot.count({
    where: { sessionId: session.id, status: 'PENDING' },
  });
  const remainingPendingAfterSkip = Math.max(0, totalPendingAll - currentCatPendingCount);
  const willDisqualifyTeams = activeParticipants
    .filter((p) => p.franchise.squadCount + remainingPendingAfterSkip < MIN_SQUAD_FOR_RESERVE)
    .map((p) => ({
      id: p.franchise.id,
      abbreviation: p.franchise.abbreviation,
      teamName: p.franchise.teamName,
      squadCount: p.franchise.squadCount,
      maxPossibleAfterSkip: p.franchise.squadCount + remainingPendingAfterSkip,
    }));

  const closeVoteActive = Boolean(
    session.closeVoteEndsAt && session.closeVoteEndsAt.getTime() > nowMs
  );
  const activeUserIdsSet = new Set(activeParticipants.map((p) => p.userId));
  const yesUserIds = closeVoteActive
    ? (session.closeVoteYesUserIds || []).filter((id) => activeUserIdsSet.has(id))
    : [];
  const noUserIds = closeVoteActive
    ? (session.closeVoteNoUserIds || []).filter((id) => activeUserIdsSet.has(id))
    : [];
  const requiredYesCount = Math.floor(activeParticipants.length / 2) + 1;
  const closeVote = closeVoteActive
    ? {
        active: true,
        endsAt: session.closeVoteEndsAt.getTime(),
        remainingMs: Math.max(0, session.closeVoteEndsAt.getTime() - nowMs),
        initiatedBy: session.closeVoteInitiatedBy,
        yesCount: yesUserIds.length,
        noCount: noUserIds.length,
        totalEligible: activeParticipants.length,
        requiredYesCount,
        myVote: yesUserIds.includes(viewerUserId)
          ? 'YES'
          : noUserIds.includes(viewerUserId)
            ? 'NO'
            : null,
      }
    : null;

  const hostVoteActive = Boolean(
    session.hostVoteEndsAt &&
      session.hostVoteEndsAt.getTime() > nowMs &&
      session.hostVoteTargetUserId
  );
  // Voting excludes the current host: current host only has the "I'm Here" cancel button.
  const nonHostParticipants = activeParticipants.filter((p) => p.userId !== room.hostUserId);
  const nonHostUserIdsSet = new Set(nonHostParticipants.map((p) => p.userId));
  const hostYesIds = hostVoteActive
    ? (session.hostVoteYesUserIds || []).filter((id) => nonHostUserIdsSet.has(id))
    : [];
  const hostNoIds = hostVoteActive
    ? (session.hostVoteNoUserIds || []).filter((id) => nonHostUserIdsSet.has(id))
    : [];
  const hostTarget = hostVoteActive
    ? nonHostParticipants.find((p) => p.userId === session.hostVoteTargetUserId) || null
    : null;
  const hostEligibleCount = nonHostParticipants.length;
  const hostRequiredYesCount = hostEligibleCount > 0 ? Math.floor(hostEligibleCount / 2) + 1 : 1;
  const hostCooldownEndsAt =
    session.hostVoteCooldownUntil && session.hostVoteCooldownUntil.getTime() > nowMs
      ? session.hostVoteCooldownUntil.getTime()
      : null;
  const hostTransferVote = hostVoteActive
    ? {
        active: true,
        endsAt: session.hostVoteEndsAt.getTime(),
        remainingMs: Math.max(0, session.hostVoteEndsAt.getTime() - nowMs),
        initiatedBy: session.hostVoteInitiatedBy,
        targetUserId: session.hostVoteTargetUserId,
        targetUsername: hostTarget?.user?.username || 'owner',
        targetTeamName: hostTarget?.franchise?.teamName || 'Next Owner',
        yesCount: hostYesIds.length,
        noCount: hostNoIds.length,
        totalEligible: hostEligibleCount,
        requiredYesCount: hostRequiredYesCount,
        isCurrentHost: room.hostUserId === viewerUserId,
        myVote: hostYesIds.includes(viewerUserId)
          ? 'YES'
          : hostNoIds.includes(viewerUserId)
            ? 'NO'
            : null,
        cooldownEndsAt: hostCooldownEndsAt,
      }
    : {
        active: false,
        cooldownEndsAt: hostCooldownEndsAt,
      };

  const serializedFranchises = activeParticipants.map((p) => {
    const f = p.franchise;
    return {
      id: f.id,
      userId: p.userId,
      username: p.user.username,
      fullName: formatUserFullName(p.user, p.user.username),
      isHost: p.userId === room.hostUserId,
      teamName: f.teamName,
      abbreviation: f.abbreviation,
      teamColour: f.teamColour,
      initialPurse: f.initialPurse.toString(),
      initialPurseCrores: rupeesToCrores(f.initialPurse),
      remainingPurse: f.remainingPurse.toString(),
      remainingPurseCrores: rupeesToCrores(f.remainingPurse),
      spentCrores: rupeesToCrores(f.initialPurse - f.remainingPurse),
      squadCount: f.squadCount,
      overseasCount: f.overseasCount,
      isLeading: session.highestBidderFranchiseId === f.id,
      isDoneWithCategory: skipVoteSet.has(f.id),
      isWithdrawn: withdrawnSet.has(f.id),
      hasBidOnCurrentLot: biddersSet.has(f.id),
    };
  });

  return {
    serverNow: nowMs,
    room: {
      id: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      hostUserId: room.hostUserId,
      hostUsername: room.host.username,
      isHost: room.hostUserId === viewerUserId,
    },
    session: {
      id: session.id,
      phase: session.phase,
      currentCategory: session.currentCategory,
      currentCategoryLabel: CATEGORY_LABELS[session.currentCategory] || session.currentCategory,
      categoryIndex: session.categoryIndex,
      categories: CATEGORY_ORDER.map((key) => ({ key, label: CATEGORY_LABELS[key] })),
      isPaused: session.isPaused,
      phaseEndsAt: session.phaseEndsAt ? session.phaseEndsAt.getTime() : null,
      remainingMs,
      currentBidAmount: currentBidRupees !== null ? currentBidRupees.toString() : null,
      currentBidCrores: currentBidRupees !== null ? rupeesToCrores(currentBidRupees) : null,
      nextBidAmount: nextBidRupees.toString(),
      nextBidCrores: rupeesToCrores(nextBidRupees),
      incrementLakhs,
      highestBidderFranchiseId: session.highestBidderFranchiseId,
      highestBidderUserId: session.highestBidderUserId,
      highestBidder: highestBidderFranchise
        ? {
            id: highestBidderFranchise.id,
            userId: highestBidderFranchise.participant?.userId || session.highestBidderUserId,
            username: highestBidderFranchise.participant?.user?.username || 'team',
            teamName: highestBidderFranchise.teamName,
            abbreviation: highestBidderFranchise.abbreviation,
            teamColour: highestBidderFranchise.teamColour,
            hasLeft:
              !highestBidderFranchise.participant ||
              !ACTIVE_PARTICIPANT_STATUSES.includes(highestBidderFranchise.participant.status),
          }
        : null,
      bidCount: session.bidCount,
      version: session.version,
      skipVotesCount,
      activeFranchiseCount,
      canSkipCategory:
        activeFranchiseCount > 0 &&
        skipVotesCount === activeFranchiseCount &&
        currentCatPendingCount > 0 &&
        session.phase !== 'POOL_PREVIEW' &&
        session.phase !== 'COMPLETED',
      isCategorySkipped,
      skipCategoryImpact: {
        pendingInCurrentCategory: currentCatPendingCount,
        skippedInCurrentCategory: currentCatSkippedCount,
        remainingAfterSkip: remainingPendingAfterSkip,
        willDisqualifyTeams,
      },
      closeVote,
      hostTransferVote,
    },
    currentLot: currentLot
      ? {
          id: currentLot.id,
          lotNumber: currentLot.lotNumber,
          category: currentLot.category,
          categoryLabel: CATEGORY_LABELS[currentLot.category] || currentLot.category,
          status: currentLot.status,
          basePrice: currentLot.basePrice.toString(),
          basePriceCrores: rupeesToCrores(currentLot.basePrice),
          winningPrice: currentLot.winningPrice ? currentLot.winningPrice.toString() : null,
          winningPriceCrores: currentLot.winningPrice
            ? rupeesToCrores(currentLot.winningPrice)
            : null,
          winningFranchise: currentLot.winningFranchise
            ? {
                id: currentLot.winningFranchise.id,
                teamName: currentLot.winningFranchise.teamName,
                abbreviation: currentLot.winningFranchise.abbreviation,
                teamColour: currentLot.winningFranchise.teamColour,
                username: currentLot.winningFranchise.participant.user.username,
              }
            : null,
          player: serializePlayer(currentLot.player),
        }
      : null,
    myFranchise: viewerFranchise
      ? {
          id: viewerFranchise.id,
          userId: viewerUserId,
          teamName: viewerFranchise.teamName,
          abbreviation: viewerFranchise.abbreviation,
          teamColour: viewerFranchise.teamColour,
          initialPurse: viewerFranchise.initialPurse.toString(),
          initialPurseCrores: rupeesToCrores(viewerFranchise.initialPurse),
          remainingPurse: viewerFranchise.remainingPurse.toString(),
          remainingPurseCrores: rupeesToCrores(viewerFranchise.remainingPurse),
          spentCrores: rupeesToCrores(viewerFranchise.initialPurse - viewerFranchise.remainingPurse),
          squadCount: viewerFranchise.squadCount,
          overseasCount: viewerFranchise.overseasCount,
          isWithdrawn: isViewerWithdrawn,
          isDoneWithCategory: skipVoteSet.has(viewerFranchise.id),
          isLeading: isViewerLeading,
          canBid: cannotBidReason === '',
          cannotBidReason,
        }
      : null,
    franchises: serializedFranchises,
    mySquad: squadRows.map((entry) => ({
      id: entry.id,
      lotId: entry.lotId,
      purchasePrice: entry.purchasePrice.toString(),
      purchasePriceCrores: rupeesToCrores(entry.purchasePrice),
      isOverseas: entry.isOverseas,
      acquiredAt: entry.acquiredAt,
      player: serializePlayer(entry.player),
    })),
    categoryPool: randomizedCategoryPool,
    feed: session.events.map((ev) => ({
      id: ev.id,
      text: ev.message,
      teamAbbr: ev.teamAbbr,
      teamColor: ev.teamColor,
      createdAt: ev.createdAt,
    })),
    categoryCounts,
  };
}

function broadcastUpdate(roomId, roomCode, extraEvent = null, extraPayload = null) {
  emitToRoom(roomId, 'auction:updated', { roomCode, timestamp: Date.now() });
  if (extraEvent) {
    emitToRoom(roomId, extraEvent, { roomCode, ...extraPayload });
  }
}

export function scheduleFromSession(roomId, phaseEndsAt, isPaused, phase) {
  if (isPaused || !phaseEndsAt || phase === 'COMPLETED') {
    clearAuctionTimer(roomId);
    return;
  }
  const targetMs = phaseEndsAt instanceof Date ? phaseEndsAt.getTime() : Number(phaseEndsAt);
  scheduleAuctionTimer(roomId, targetMs, async (targetRoomId) => {
    await advanceRoomPhase(targetRoomId);
  });
}

/**
 * Called inside startAuction transaction (rooms.service.js)
 * Sets up category-wise shuffled player queue and picks the first random player.
 */
export async function initializeAuctionSession(
  tx,
  roomId,
  startsAtMs = Date.now() + START_COUNTDOWN_MS,
  teamCount = null
) {
  const existing = await tx.auctionSession.findUnique({ where: { roomId } });
  if (existing) {
    return existing;
  }

  const allPlayers = await tx.player.findMany({
    where: { isActive: true },
  });

  if (allPlayers.length === 0) {
    throw new AppError(
      409,
      'No active players are available to start the auction.',
      'NO_PLAYERS_AVAILABLE'
    );
  }

  const effectiveTeamCount =
    Number.isInteger(Number(teamCount)) && Number(teamCount) >= 1
      ? Number(teamCount)
      : await tx.roomParticipant.count({
          where: {
            roomId,
            status: { in: ACTIVE_PARTICIPANT_STATUSES },
          },
        });

  const selectedPlayers = selectBalancedAuctionPool(allPlayers, effectiveTeamCount);

  if (selectedPlayers.length === 0) {
    throw new AppError(
      409,
      'No active players matched the auction pool selection.',
      'NO_PLAYERS_AVAILABLE'
    );
  }

  // Group selected players by category and shuffle randomly within each category
  const orderedLots = [];
  let lotNumber = 1;
  let firstCategory = null;
  let firstCategoryIndex = 0;

  CATEGORY_ORDER.forEach((category, categoryOrder) => {
    const inCategory = selectedPlayers.filter((p) => p.category === category);
    let categoryPlayers;
    if (category === 'MARQUEE') {
      // Marquee comes role-by-role (BATTER -> ALL_ROUNDER -> WICKETKEEPER -> FAST_BOWLER -> SPINNER),
      // shuffled randomly within each role group.
      const ordered = [];
      const seenRoleIds = new Set();
      MARQUEE_ROLE_ORDER.forEach((role) => {
        const roleGroup = shuffleCrypto(inCategory.filter((p) => p.primaryRole === role));
        roleGroup.forEach((p) => {
          ordered.push(p);
          seenRoleIds.add(p.id);
        });
      });
      const extras = shuffleCrypto(inCategory.filter((p) => !seenRoleIds.has(p.id)));
      categoryPlayers = [...ordered, ...extras];
    } else {
      categoryPlayers = shuffleCrypto(inCategory);
    }
    if (categoryPlayers.length > 0 && firstCategory === null) {
      firstCategory = category;
      firstCategoryIndex = categoryOrder;
    }
    categoryPlayers.forEach((player, pickOrder) => {
      orderedLots.push({
        playerId: player.id,
        category,
        categoryOrder,
        pickOrder,
        lotNumber: lotNumber++,
        basePrice: player.basePrice,
        player,
      });
    });
  });

  const firstLotSpec = orderedLots[0];
  const session = await tx.auctionSession.create({
    data: {
      roomId,
      currentCategory: firstCategory,
      categoryIndex: firstCategoryIndex,
      phase: 'POOL_PREVIEW',
      isPaused: false,
      phaseEndsAt: new Date(startsAtMs + CATEGORY_POOL_PREVIEW_MS),
      version: 1,
    },
  });

  await tx.auctionLot.createMany({
    data: orderedLots.map((spec) => ({
      sessionId: session.id,
      roomId,
      playerId: spec.playerId,
      category: spec.category,
      categoryOrder: spec.categoryOrder,
      pickOrder: spec.pickOrder,
      lotNumber: spec.lotNumber,
      status: 'PENDING',
      basePrice: spec.basePrice,
      startedAt: null,
    })),
  });

  await addAuctionEvent(
    tx,
    session.id,
    `${CATEGORY_LABELS[firstCategory]} pool preview — ${orderedLots.filter((l) => l.category === firstCategory).length} players`
  );

  void incrementDailyMetrics({ auctionsStarted: 1 });
  void recordRoomSize(effectiveTeamCount);
  return session;
}

/**
 * Server-driven state machine transition:
 *   INTRO   -> BIDDING (15s timer)
 *   BIDDING -> HAMMER (resolves SOLD / UNSOLD atomically, deducts purse, adds SquadPlayer)
 *   HAMMER  -> REVEAL (4.1s reveal screen)
 *   REVEAL  -> next random lot INTRO (or COMPLETED if no lots left)
 */
export async function advanceRoomPhase(roomId) {
  const result = await prisma.$transaction(async (tx) => {
    await acquireAuctionLock(tx, roomId);

    const session = await tx.auctionSession.findUnique({
      where: { roomId },
      include: {
        room: {
          select: {
            id: true,
            roomCode: true,
            hostUserId: true,
            status: true,
            participants: {
              where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
              include: { franchise: true },
            },
          },
        },
      },
    });

    if (!session || session.isPaused || session.phase === 'COMPLETED') {
      return null;
    }
    if (session.room.status !== 'LIVE') {
      return null;
    }

    const dbNow = await getDbNow(tx);

    // Guard against stale timers firing early
    if (session.phaseEndsAt && dbNow.getTime() + 80 < session.phaseEndsAt.getTime()) {
      return {
        rescheduleOnly: true,
        roomId,
        phaseEndsAt: session.phaseEndsAt,
        isPaused: session.isPaused,
        phase: session.phase,
      };
    }

    const now = dbNow;

    if (session.phase === 'POOL_PREVIEW') {
      const activeParticipants = session.room.participants.filter((p) => p.franchise);
      const nextPick = await pickNextPendingLot(
        tx,
        session.id,
        session.categoryIndex,
        activeParticipants,
        now
      );

      if (!nextPick) {
        const done = await completeAuctionTx(
          tx,
          session,
          roomId,
          now,
          'Auction completed — no remaining players can be afforded or signed!'
        );
        return { roomId, roomCode: session.room.roomCode, ...done };
      }

      const nextLot = nextPick.lot;
      const targetCategory = nextPick.category;
      const targetCategoryIndex = nextPick.categoryIndex;

      await tx.auctionLot.update({
        where: { id: nextLot.id },
        data: { status: 'ACTIVE', startedAt: now },
      });

      const introDuration =
        nextLot.lotNumber === 1 ? FIRST_INTRO_DURATION_MS : INTRO_DURATION_MS;
      const endsAt = new Date(now.getTime() + introDuration);
      const updated = await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          currentCategory: targetCategory,
          categoryIndex: targetCategoryIndex,
          phase: 'INTRO',
          currentLotId: nextLot.id,
          currentBidAmount: null,
          highestBidderFranchiseId: null,
          highestBidderUserId: null,
          bidCount: 0,
          phaseEndsAt: endsAt,
          pausedRemainingMs: null,
          version: { increment: 1 },
        },
      });

      await addAuctionEvent(
        tx,
        session.id,
        `${nextLot.player.fullName} enters the arena (${CATEGORY_LABELS[targetCategory]})`
      );

      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    if (session.phase === 'INTRO') {
      const lot = session.currentLotId
        ? await tx.auctionLot.findUnique({
            where: { id: session.currentLotId },
            include: { player: true, withdrawals: { select: { franchiseId: true } } },
          })
        : null;

      if (lot) {
        await lockLotForUpdate(tx, lot.id);
      }

      const activeParticipants = session.room.participants.filter((p) => p.franchise);
      const withdrawnSet = new Set(lot?.withdrawals.map((w) => w.franchiseId) || []);
      const canAnyoneBid = lot
        ? hasAnyEligibleOutbidder(activeParticipants, lot, session, withdrawnSet, lot.basePrice)
        : false;

      if (lot && !canAnyoneBid) {
        // Nobody can legally afford/bid on base price -> skip 15s wait and mark UNSOLD immediately.
        await tx.auctionLot.update({
          where: { id: lot.id },
          data: { status: 'UNSOLD', resolvedAt: now },
        });
        await addAuctionEvent(
          tx,
          session.id,
          `No eligible bidders for ${lot.player.fullName} — goes unsold`
        );
        const endsAt = new Date(now.getTime() + HAMMER_DURATION_MS);
        await tx.auctionSession.update({
          where: { id: session.id },
          data: {
            phase: 'HAMMER',
            phaseEndsAt: endsAt,
            pausedRemainingMs: null,
            version: { increment: 1 },
          },
        });
        return {
          roomId,
          roomCode: session.room.roomCode,
          phase: 'HAMMER',
          phaseEndsAt: endsAt,
          isPaused: false,
        };
      }

      const endsAt = new Date(now.getTime() + BIDDING_DURATION_MS);
      const updated = await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          phase: 'BIDDING',
          phaseEndsAt: endsAt,
          pausedRemainingMs: null,
          version: { increment: 1 },
        },
      });
      await addAuctionEvent(tx, session.id, 'Bidding is open');
      if (lot) {
        const catSkipVotes = await tx.categorySkipVote.findMany({
          where: { sessionId: session.id, category: session.currentCategory },
          select: { franchiseId: true },
        });
        const skipVoteSet = new Set(catSkipVotes.map((v) => v.franchiseId));
        await autoWithdrawIneligibleTeamsTx(
          tx,
          updated,
          lot,
          activeParticipants,
          withdrawnSet,
          lot.basePrice,
          skipVoteSet,
          session.room.hostUserId
        );
        const autoClosed = await tryResolveIfNoEligibleBiddersTx(
          tx,
          updated,
          roomId,
          activeParticipants,
          session.room.status
        );
        if (autoClosed) {
          return {
            roomId,
            roomCode: session.room.roomCode,
            phase: autoClosed.phase,
            phaseEndsAt: autoClosed.phaseEndsAt,
            isPaused: false,
          };
        }
      }
      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    if (session.phase === 'BIDDING') {
      if (!session.currentLotId) {
        return null;
      }

      // Row-level PostgreSQL lock prevents race with last-millisecond bid placement.
      const lockedLot = await lockLotForUpdate(tx, session.currentLotId);
      if (!lockedLot || lockedLot.status !== 'ACTIVE') {
        return null;
      }

      // Re-check authoritative deadline inside the row lock.
      const freshSession = await tx.auctionSession.findUnique({
        where: { id: session.id },
        select: { phaseEndsAt: true, isPaused: true, phase: true },
      });
      if (!freshSession || freshSession.isPaused || freshSession.phase !== 'BIDDING') {
        return null;
      }
      if (freshSession.phaseEndsAt && dbNow.getTime() + 50 < freshSession.phaseEndsAt.getTime()) {
        return {
          rescheduleOnly: true,
          roomId,
          phaseEndsAt: freshSession.phaseEndsAt,
          isPaused: false,
          phase: 'BIDDING',
        };
      }

      const lot = await tx.auctionLot.findUnique({
        where: { id: session.currentLotId },
        include: { player: true },
      });

      if (!lot || lot.status !== 'ACTIVE') {
        return null;
      }

      if (session.highestBidderFranchiseId && session.currentBidAmount !== null) {
        const winner = await tx.franchise.findUnique({
          where: { id: session.highestBidderFranchiseId },
        });
        const overseas = !isIndianNationality(lot.player.nationality);

        await tx.auctionLot.update({
          where: { id: lot.id },
          data: {
            status: 'SOLD',
            winningFranchiseId: session.highestBidderFranchiseId,
            winningPrice: session.currentBidAmount,
            resolvedAt: now,
          },
        });

        await tx.franchise.update({
          where: { id: session.highestBidderFranchiseId },
          data: {
            remainingPurse: { decrement: session.currentBidAmount },
            squadCount: { increment: 1 },
            overseasCount: overseas ? { increment: 1 } : undefined,
          },
        });

        await tx.squadPlayer.create({
          data: {
            roomId,
            franchiseId: session.highestBidderFranchiseId,
            playerId: lot.playerId,
            lotId: lot.id,
            purchasePrice: session.currentBidAmount,
            isOverseas: overseas,
          },
        });

        void incrementDailyMetrics({ lotsSold: 1 });
        const { lastName } = splitPlayerName(lot.player.fullName);
        await addAuctionEvent(
          tx,
          session.id,
          `${winner?.abbreviation || 'TEAM'} wins ${lastName || lot.player.fullName} for ${formatCrores(session.currentBidAmount)} Cr`,
          winner
        );
      } else {
        await tx.auctionLot.update({
          where: { id: lot.id },
          data: {
            status: 'UNSOLD',
            resolvedAt: now,
          },
        });
        void incrementDailyMetrics({ lotsUnsold: 1 });
        await addAuctionEvent(tx, session.id, `${lot.player.fullName} goes unsold`);
      }

      const endsAt = new Date(now.getTime() + HAMMER_DURATION_MS);
      const updated = await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          phase: 'HAMMER',
          phaseEndsAt: endsAt,
          pausedRemainingMs: null,
          version: { increment: 1 },
        },
      });
      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    if (session.phase === 'HAMMER') {
      const endsAt = new Date(now.getTime() + REVEAL_DURATION_MS);
      const updated = await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          phase: 'REVEAL',
          phaseEndsAt: endsAt,
          pausedRemainingMs: null,
          version: { increment: 1 },
        },
      });
      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    if (session.phase === 'REVEAL') {
      // Auto-end auction early if all active teams already hit 20/20 players!
      const activeParticipants = session.room.participants.filter((p) => p.franchise);
      if (areAllActiveTeamsFull(activeParticipants)) {
        const done = await completeAuctionTx(
          tx,
          session,
          roomId,
          now,
          'All active franchises reached 20/20 players — moving to Playing XI selection!'
        );
        return { roomId, roomCode: session.room.roomCode, ...done };
      }

      const nextPick = await pickNextPendingLot(
        tx,
        session.id,
        session.categoryIndex,
        activeParticipants,
        now
      );
      if (!nextPick) {
        const done = await completeAuctionTx(
          tx,
          session,
          roomId,
          now,
          'Auction completed — no remaining players can be afforded or signed!'
        );
        return { roomId, roomCode: session.room.roomCode, ...done };
      }

      const categoryChanged = nextPick.category !== session.currentCategory;
      if (categoryChanged) {
        const previewEndsAt = new Date(now.getTime() + CATEGORY_POOL_PREVIEW_MS);
        const catCount = await tx.auctionLot.count({
          where: {
            sessionId: session.id,
            category: nextPick.category,
            status: 'PENDING',
          },
        });
        const updated = await tx.auctionSession.update({
          where: { id: session.id },
          data: {
            currentCategory: nextPick.category,
            categoryIndex: nextPick.categoryIndex,
            phase: 'POOL_PREVIEW',
            currentLotId: null,
            currentBidAmount: null,
            highestBidderFranchiseId: null,
            highestBidderUserId: null,
            bidCount: 0,
            phaseEndsAt: previewEndsAt,
            pausedRemainingMs: null,
            version: { increment: 1 },
          },
        });

        await addAuctionEvent(
          tx,
          session.id,
          `${CATEGORY_LABELS[nextPick.category]} pool preview — ${catCount} players`
        );

        return {
          roomId,
          roomCode: session.room.roomCode,
          phase: updated.phase,
          phaseEndsAt: updated.phaseEndsAt,
          isPaused: false,
        };
      }

      await tx.auctionLot.update({
        where: { id: nextPick.lot.id },
        data: { status: 'ACTIVE', startedAt: now },
      });

      const endsAt = new Date(now.getTime() + INTRO_DURATION_MS);
      const updated = await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          currentCategory: nextPick.category,
          categoryIndex: nextPick.categoryIndex,
          phase: 'INTRO',
          currentLotId: nextPick.lot.id,
          currentBidAmount: null,
          highestBidderFranchiseId: null,
          highestBidderUserId: null,
          bidCount: 0,
          phaseEndsAt: endsAt,
          pausedRemainingMs: null,
          version: { increment: 1 },
        },
      });

      await addAuctionEvent(
        tx,
        session.id,
        categoryChanged
          ? `Category: ${CATEGORY_LABELS[nextPick.category]} • ${nextPick.lot.player.fullName} is in the tunnel`
          : `${nextPick.lot.player.fullName} is in the tunnel`
      );
      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    return null;
  });

  if (!result) return;
  scheduleFromSession(result.roomId, result.phaseEndsAt, result.isPaused, result.phase);
  if (!result.rescheduleOnly) {
    broadcastUpdate(result.roomId, result.roomCode, 'auction:phaseChanged', {
      phase: result.phase,
    });
  }
}

export async function recoverActiveAuctionTimers() {
  const activeSessions = await prisma.auctionSession.findMany({
    where: {
      isPaused: false,
      phase: { in: ['POOL_PREVIEW', 'INTRO', 'BIDDING', 'HAMMER', 'REVEAL'] },
      room: { status: 'LIVE' },
    },
    select: {
      roomId: true,
      phase: true,
      phaseEndsAt: true,
      isPaused: true,
    },
  });

  for (const s of activeSessions) {
    scheduleFromSession(s.roomId, s.phaseEndsAt, s.isPaused, s.phase);
  }
  if (activeSessions.length > 0) {
    console.log(`[auction-scheduler] recovered ${activeSessions.length} active auction timer(s)`);
  }

  // Recover active close-room and host-transfer vote timers across server restarts.
  const activeVoteSessions = await prisma.auctionSession.findMany({
    where: {
      OR: [
        { closeVoteEndsAt: { not: null } },
        { hostVoteEndsAt: { not: null } },
      ],
      room: { status: { in: ['LIVE', 'PAUSED'] } },
    },
    select: {
      roomId: true,
      closeVoteEndsAt: true,
      hostVoteEndsAt: true,
    },
  });
  for (const vs of activeVoteSessions) {
    if (vs.closeVoteEndsAt) {
      scheduleCloseVoteExpiry(vs.roomId, vs.closeVoteEndsAt.getTime());
    }
    if (vs.hostVoteEndsAt) {
      scheduleHostVoteResolution(vs.roomId, vs.hostVoteEndsAt.getTime());
    }
  }
}

export async function getAuctionState(userId, rawIdentifier) {
  const state = await prisma.$transaction(async (tx) => {
    const room = await findRoomForAuction(tx, rawIdentifier);
    ensureActiveMember(room, userId);

    if (!room.auctionSession) {
      throw new AppError(
        409,
        'The live auction session has not started yet.',
        'AUCTION_NOT_STARTED'
      );
    }

    return buildSerializedState(tx, room.id, userId);
  });

  return state;
}

export async function placeBid(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    const participant = ensureActiveMember(room, userId);
    const franchise = participant.franchise;
    const session = room.auctionSession;

    if (!session || room.status !== 'LIVE') {
      throw new AppError(409, 'Auction is not currently live.', 'AUCTION_NOT_LIVE');
    }
    if (session.isPaused) {
      throw new AppError(409, 'Auction is paused.', 'AUCTION_PAUSED');
    }
    if (session.phase !== 'BIDDING') {
      throw new AppError(409, 'Bidding is not open right now.', 'BIDDING_CLOSED');
    }
    if (!session.currentLotId) {
      throw new AppError(409, 'No active player on the block.', 'NO_ACTIVE_LOT');
    }

    // Row-level PostgreSQL lock ensures bid placement never races with timer finalization.
    const lockedLot = await lockLotForUpdate(tx, session.currentLotId);
    if (!lockedLot || lockedLot.status !== 'ACTIVE') {
      throw new AppError(409, 'This lot has already been resolved.', 'BIDDING_CLOSED');
    }

    const dbNow = await getDbNow(tx);
    if (session.phaseEndsAt && dbNow.getTime() >= session.phaseEndsAt.getTime()) {
      throw new AppError(409, 'Bidding timer has ended.', 'BIDDING_CLOSED');
    }

    const lot = await tx.auctionLot.findUnique({
      where: { id: session.currentLotId },
      include: {
        player: true,
        withdrawals: { where: { franchiseId: franchise?.id || '' } },
      },
    });

    if (!lot) {
      throw new AppError(404, 'Current auction lot not found.', 'LOT_NOT_FOUND');
    }

    const nextBidRupees = session.currentBidAmount !== null
      ? session.currentBidAmount + getBidIncrementRupees(session.currentBidAmount)
      : lot.basePrice;

    const isLeading = session.highestBidderFranchiseId === franchise?.id;
    const isWithdrawn = lot.withdrawals.length > 0;
    const reason = computeCannotBidReason({
      session,
      lot,
      franchise,
      isWithdrawn,
      isLeading,
      nextBidRupees,
    });

    if (reason) {
      throw new AppError(409, reason, 'BID_REJECTED');
    }

    const previousFranchise = session.highestBidderFranchiseId
      ? await tx.franchise.findUnique({
          where: { id: session.highestBidderFranchiseId },
          select: { abbreviation: true },
        })
      : null;

    await tx.auctionBid.create({
      data: {
        sessionId: session.id,
        lotId: lot.id,
        franchiseId: franchise.id,
        userId,
        amount: nextBidRupees,
      },
    });

    void incrementDailyMetrics({ bidsPlaced: 1 });
    const endsAt = new Date(dbNow.getTime() + BIDDING_DURATION_MS);
    const updatedSession = await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        currentBidAmount: nextBidRupees,
        highestBidderFranchiseId: franchise.id,
        highestBidderUserId: userId,
        bidCount: { increment: 1 },
        phaseEndsAt: endsAt,
        version: { increment: 1 },
      },
    });

    const message = previousFranchise
      ? `${franchise.abbreviation} bids ${formatCrores(nextBidRupees)} Cr · ${previousFranchise.abbreviation} outbid`
      : `${franchise.abbreviation} bids ${formatCrores(nextBidRupees)} Cr`;

    await addAuctionEvent(tx, session.id, message, franchise);

    // Auto-withdraw any active non-leading team that can no longer afford/bid on the next increment.
    const activeParticipants = room.participants.filter((p) => p.franchise);
    const existingWithdrawals = await tx.lotWithdrawal.findMany({
      where: { lotId: lot.id },
      select: { franchiseId: true },
    });
    const withdrawnSet = new Set(existingWithdrawals.map((w) => w.franchiseId));
    const nextAfterThisBid = nextBidRupees + getBidIncrementRupees(nextBidRupees);
    await autoWithdrawIneligibleTeamsTx(
      tx,
      updatedSession,
      lot,
      activeParticipants,
      withdrawnSet,
      nextAfterThisBid,
      new Set(),
      room.hostUserId
    );

    // Check if zero eligible teams remain who can outbid -> immediately SOLD!
    const autoSold = await tryResolveIfNoEligibleBiddersTx(
      tx,
      updatedSession,
      room.id,
      activeParticipants,
      room.status
    );

    const state = await buildSerializedState(tx, room.id, userId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      phase: autoSold ? autoSold.phase : updatedSession.phase,
      phaseEndsAt: autoSold ? autoSold.phaseEndsAt : updatedSession.phaseEndsAt,
      autoSold,
      state,
      bidMeta: {
        franchiseId: franchise.id,
        abbreviation: franchise.abbreviation,
        amountCrores: rupeesToCrores(nextBidRupees),
        version: updatedSession.version,
      },
    };
  });

  scheduleFromSession(outcome.roomId, outcome.phaseEndsAt, false, outcome.phase);
  if (outcome.autoSold) {
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:phaseChanged', {
      phase: outcome.autoSold.phase,
    });
  } else {
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:bidPlaced', outcome.bidMeta);
  }
  return outcome.state;
}

/**
 * Checks whether ANY active franchise can legally outbid the current lot
 * (not withdrawn, not leading, squad < 20, OS < 8 if overseas, sufficient purse + reserve).
 * If zero eligible outbidders remain: immediately resolve SOLD (keeping even a left/removed leader's bid) or UNSOLD.
 */
async function tryResolveIfNoEligibleBiddersTx(
  tx,
  session,
  roomId,
  activeParticipants,
  roomStatus = 'LIVE'
) {
  if (
    !session ||
    session.isPaused ||
    roomStatus !== 'LIVE' ||
    session.phase !== 'BIDDING' ||
    !session.currentLotId
  ) {
    return null;
  }

  const lockedLot = await lockLotForUpdate(tx, session.currentLotId);
  if (!lockedLot || lockedLot.status !== 'ACTIVE') {
    return null;
  }

  const lot = await tx.auctionLot.findUnique({
    where: { id: session.currentLotId },
    include: {
      player: true,
      withdrawals: { select: { franchiseId: true } },
    },
  });
  if (!lot || lot.status !== 'ACTIVE') return null;

  const withdrawnSet = new Set(lot.withdrawals.map((w) => w.franchiseId));
  const nextBidRupees =
    session.currentBidAmount !== null
      ? session.currentBidAmount + getBidIncrementRupees(session.currentBidAmount)
      : lot.basePrice;

  if (hasAnyEligibleOutbidder(activeParticipants, lot, session, withdrawnSet, nextBidRupees)) {
    return null;
  }

  const now = await getDbNow(tx);
  const leadingFranchiseId = session.highestBidderFranchiseId;
  const hasLeader = Boolean(leadingFranchiseId && session.currentBidAmount !== null);

  // Never auto-unsold a lot with zero bids until the host manually clicks Withdraw
  // (even if the host cannot afford/sign the player or marked Done with category).
  if (!hasLeader) {
    const roomMeta = await tx.room.findUnique({
      where: { id: roomId },
      select: { hostUserId: true },
    });
    const hostParticipant = roomMeta
      ? activeParticipants.find((p) => p.userId === roomMeta.hostUserId && p.franchise)
      : null;
    if (hostParticipant && !withdrawnSet.has(hostParticipant.franchise.id)) {
      return null;
    }
  }

  if (hasLeader) {
    const winner = await tx.franchise.findUnique({ where: { id: leadingFranchiseId } });
    const overseas = !isIndianNationality(lot.player.nationality);

    await tx.auctionLot.update({
      where: { id: lot.id },
      data: {
        status: 'SOLD',
        winningFranchiseId: leadingFranchiseId,
        winningPrice: session.currentBidAmount,
        resolvedAt: now,
      },
    });

    await tx.franchise.update({
      where: { id: leadingFranchiseId },
      data: {
        remainingPurse: { decrement: session.currentBidAmount },
        squadCount: { increment: 1 },
        overseasCount: overseas ? { increment: 1 } : undefined,
      },
    });

    await tx.squadPlayer.create({
      data: {
        roomId,
        franchiseId: leadingFranchiseId,
        playerId: lot.playerId,
        lotId: lot.id,
        purchasePrice: session.currentBidAmount,
        isOverseas: overseas,
      },
    });

    void incrementDailyMetrics({ lotsSold: 1 });
    const { lastName } = splitPlayerName(lot.player.fullName);
    await addAuctionEvent(
      tx,
      session.id,
      `No eligible bidders remain — ${winner?.abbreviation || 'TEAM'} wins ${lastName || lot.player.fullName} for ${formatCrores(session.currentBidAmount)} Cr`,
      winner
    );
  } else {
    await tx.auctionLot.update({
      where: { id: lot.id },
      data: {
        status: 'UNSOLD',
        resolvedAt: now,
      },
    });

    void incrementDailyMetrics({ lotsUnsold: 1 });
    await addAuctionEvent(
      tx,
      session.id,
      `No eligible bidders remain — ${lot.player.fullName} goes unsold`
    );
  }

  const endsAt = new Date(now.getTime() + HAMMER_DURATION_MS);
  await tx.auctionSession.update({
    where: { id: session.id },
    data: {
      phase: 'HAMMER',
      phaseEndsAt: endsAt,
      pausedRemainingMs: null,
      version: { increment: 1 },
    },
  });

  return { phase: 'HAMMER', phaseEndsAt: endsAt, isPaused: false };
}

export async function withdrawFromLot(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    const participant = ensureActiveMember(room, userId);
    const franchise = participant.franchise;
    const session = room.auctionSession;

    if (!session || room.status !== 'LIVE') {
      throw new AppError(409, 'Auction is not currently live.', 'AUCTION_NOT_LIVE');
    }
    if (session.isPaused) {
      throw new AppError(409, 'Auction is paused.', 'AUCTION_PAUSED');
    }
    if (session.phase !== 'BIDDING' || !session.currentLotId) {
      throw new AppError(409, 'You can only withdraw while bidding is open.', 'INVALID_PHASE');
    }
    if (!franchise) {
      throw new AppError(409, 'Your franchise is not ready.', 'FRANCHISE_REQUIRED');
    }
    if (session.highestBidderFranchiseId === franchise.id) {
      throw new AppError(
        409,
        'You cannot withdraw while holding the highest bid.',
        'CANNOT_WITHDRAW_WHILE_LEADING'
      );
    }

    await tx.lotWithdrawal.upsert({
      where: {
        lotId_franchiseId: {
          lotId: session.currentLotId,
          franchiseId: franchise.id,
        },
      },
      update: {},
      create: {
        lotId: session.currentLotId,
        franchiseId: franchise.id,
        userId,
      },
    });

    await addAuctionEvent(tx, session.id, `${franchise.abbreviation} withdrew from this player`, franchise);

    const activeParticipants = room.participants.filter((p) => p.franchise);
    const autoUnsold = await tryResolveIfNoEligibleBiddersTx(
      tx,
      session,
      room.id,
      activeParticipants,
      room.status
    );

    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, state, autoUnsold };
  });

  if (outcome.autoUnsold) {
    scheduleFromSession(
      outcome.roomId,
      outcome.autoUnsold.phaseEndsAt,
      outcome.autoUnsold.isPaused,
      outcome.autoUnsold.phase
    );
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:phaseChanged', {
      phase: outcome.autoUnsold.phase,
    });
  } else {
    broadcastUpdate(outcome.roomId, outcome.roomCode);
  }
  return outcome.state;
}

export async function toggleSkipVote(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    const participant = ensureActiveMember(room, userId);
    const franchise = participant.franchise;
    const session = room.auctionSession;

    if (!session || session.phase === 'COMPLETED' || (room.status !== 'LIVE' && room.status !== 'PAUSED')) {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    if (session.phase === 'POOL_PREVIEW') {
      throw new AppError(409, 'Please wait for the category pool preview to finish.', 'POOL_PREVIEW_ACTIVE');
    }
    if (!franchise) {
      throw new AppError(409, 'Your franchise is not ready.', 'FRANCHISE_REQUIRED');
    }

    const [pendingInCat, skippedInCat] = await Promise.all([
      tx.auctionLot.count({
        where: { sessionId: session.id, category: session.currentCategory, status: 'PENDING' },
      }),
      tx.auctionLot.count({
        where: { sessionId: session.id, category: session.currentCategory, status: 'SKIPPED' },
      }),
    ]);
    if (pendingInCat === 0 && skippedInCat > 0) {
      throw new AppError(
        409,
        'This category has already been skipped. Wait for the current player to finish.',
        'CATEGORY_ALREADY_SKIPPED'
      );
    }

    const existing = await tx.categorySkipVote.findUnique({
      where: {
        sessionId_category_franchiseId: {
          sessionId: session.id,
          category: session.currentCategory,
          franchiseId: franchise.id,
        },
      },
    });

    const activeLot = session.currentLotId
      ? await tx.auctionLot.findUnique({
          where: { id: session.currentLotId },
          include: { player: true },
        })
      : null;

    const isHost = participant.userId === room.hostUserId;
    let phaseChanged = null;
    if (existing) {
      // Undo "Done with category": non-hosts are re-enabled to bid on the current lot if still eligible.
      // Host is never auto-withdrawn for Done, so we don't clear a manual host withdrawal here.
      await tx.categorySkipVote.delete({ where: { id: existing.id } });
      if (!isHost && activeLot && activeLot.status === 'ACTIVE') {
        const nextBidRupees =
          session.currentBidAmount !== null
            ? session.currentBidAmount + getBidIncrementRupees(session.currentBidAmount)
            : activeLot.basePrice;
        const cannotBidIfActive = computeCannotBidReason({
          session: { ...session, phase: 'BIDDING', isPaused: false, phaseEndsAt: null },
          lot: activeLot,
          franchise,
          isWithdrawn: false,
          isLeading: session.highestBidderFranchiseId === franchise.id,
          nextBidRupees,
        });
        if (!cannotBidIfActive) {
          await tx.lotWithdrawal.deleteMany({
            where: { lotId: activeLot.id, franchiseId: franchise.id },
          });
        }
      }
      await addAuctionEvent(tx, session.id, `${franchise.abbreviation} is active again (can bid)`, franchise);
    } else {
      // Mark "Done with category": auto-withdraw non-host franchises (unless currently leading).
      // Host stays eligible until they manually click Withdraw or Skip Category.
      await tx.categorySkipVote.create({
        data: {
          sessionId: session.id,
          category: session.currentCategory,
          franchiseId: franchise.id,
          userId,
        },
      });
      if (
        !isHost &&
        activeLot &&
        activeLot.status === 'ACTIVE' &&
        session.highestBidderFranchiseId !== franchise.id
      ) {
        await tx.lotWithdrawal.createMany({
          data: [
            {
              lotId: activeLot.id,
              franchiseId: franchise.id,
              userId,
            },
          ],
          skipDuplicates: true,
        });
      }
      await addAuctionEvent(
        tx,
        session.id,
        isHost
          ? `${franchise.abbreviation} is done with this category (use Withdraw or Skip Category)`
          : `${franchise.abbreviation} is done with this category (auto-withdrawn)`,
        franchise
      );

      if (
        !isHost &&
        activeLot &&
        activeLot.status === 'ACTIVE' &&
        session.phase === 'BIDDING' &&
        !session.isPaused &&
        room.status === 'LIVE'
      ) {
        const activeParticipants = room.participants.filter((p) => p.franchise);
        phaseChanged = await tryResolveIfNoEligibleBiddersTx(
          tx,
          session,
          room.id,
          activeParticipants,
          room.status
        );
      }
    }

    const state = await buildSerializedState(tx, room.id, userId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      phaseChanged,
      state,
    };
  });

  if (outcome.phaseChanged) {
    scheduleFromSession(outcome.roomId, outcome.phaseChanged.phaseEndsAt, false, outcome.phaseChanged.phase);
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:phaseChanged', {
      phase: outcome.phaseChanged.phase,
    });
  } else {
    broadcastUpdate(outcome.roomId, outcome.roomCode);
  }
  return outcome.state;
}

export async function getMySquad(userId, rawIdentifier, { search = '', role = 'All', sort = 'cost', dir = 'desc' }) {
  return prisma.$transaction(async (tx) => {
    const room = await findRoomForAuction(tx, rawIdentifier);
    const participant = ensureActiveMember(room, userId);
    const franchise = participant.franchise;

    if (!franchise) {
      return { squad: [], summary: { squadCount: 0, overseasCount: 0, remainingPurseCrores: 120, spentCrores: 0 } };
    }

    const rows = await tx.squadPlayer.findMany({
      where: { franchiseId: franchise.id },
      include: { player: true },
    });

    let items = rows.map((entry) => ({
      id: entry.id,
      lotId: entry.lotId,
      purchasePrice: entry.purchasePrice.toString(),
      purchasePriceCrores: rupeesToCrores(entry.purchasePrice),
      isOverseas: entry.isOverseas,
      acquiredAt: entry.acquiredAt,
      player: serializePlayer(entry.player),
    }));

    if (role && role !== 'All') {
      const targetRole = role.toLowerCase();
      items = items.filter(
        (item) => item.player.primaryRoleLabel.toLowerCase() === targetRole
      );
    }

    if (search) {
      const q = search.toLowerCase();
      items = items.filter((item) =>
        `${item.player.fullName} ${item.player.nationality}`.toLowerCase().includes(q)
      );
    }

    const mult = dir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      if (sort === 'name') return a.player.fullName.localeCompare(b.player.fullName) * mult;
      if (sort === 'age') {
        const dobA = String(a.player.dateOfBirth || '');
        const dobB = String(b.player.dateOfBirth || '');
        if (dobA === dobB) return 0;
        return (dobA < dobB ? 1 : -1) * mult;
      }
      return (a.purchasePriceCrores - b.purchasePriceCrores) * mult;
    });

    return {
      squad: items,
      summary: {
        squadCount: franchise.squadCount,
        overseasCount: franchise.overseasCount,
        remainingPurseCrores: rupeesToCrores(franchise.remainingPurse),
        spentCrores: rupeesToCrores(franchise.initialPurse - franchise.remainingPurse),
      },
    };
  });
}

export async function pauseAuction(hostUserId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureHost(room, hostUserId);
    const session = room.auctionSession;

    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    if (session.isPaused) {
      const state = await buildSerializedState(tx, room.id, hostUserId);
      return { roomId: room.id, roomCode: room.roomCode, state };
    }
    if (session.phase !== 'BIDDING') {
      throw new AppError(409, 'You can only pause while bidding is live.', 'CANNOT_PAUSE_NOW');
    }

    const remainingMs = session.phaseEndsAt
      ? Math.max(1000, session.phaseEndsAt.getTime() - Date.now())
      : BIDDING_DURATION_MS;

    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        isPaused: true,
        pausedRemainingMs: remainingMs,
        phaseEndsAt: null,
        version: { increment: 1 },
      },
    });
    await tx.room.update({
      where: { id: room.id },
      data: { status: 'PAUSED' },
    });
    await addAuctionEvent(tx, session.id, 'Host paused the auction');

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return { roomId: room.id, roomCode: room.roomCode, state };
  });

  clearAuctionTimer(outcome.roomId);
  broadcastUpdate(outcome.roomId, outcome.roomCode);
  return outcome.state;
}

export async function resumeAuction(hostUserId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureHost(room, hostUserId);
    const session = room.auctionSession;

    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    if (!session.isPaused) {
      const state = await buildSerializedState(tx, room.id, hostUserId);
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        phase: session.phase,
        phaseEndsAt: session.phaseEndsAt,
        state,
      };
    }

    const remainingMs = Math.max(1000, session.pausedRemainingMs ?? BIDDING_DURATION_MS);
    const endsAt = new Date(Date.now() + remainingMs);

    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        isPaused: false,
        pausedRemainingMs: null,
        phaseEndsAt: endsAt,
        version: { increment: 1 },
      },
    });
    await tx.room.update({
      where: { id: room.id },
      data: { status: 'LIVE' },
    });
    await addAuctionEvent(tx, session.id, 'Host resumed the auction');

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      phase: session.phase,
      phaseEndsAt: endsAt,
      state,
    };
  });

  scheduleFromSession(outcome.roomId, outcome.phaseEndsAt, false, outcome.phase);
  broadcastUpdate(outcome.roomId, outcome.roomCode);
  return outcome.state;
}

export async function skipCategory(hostUserId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureHost(room, hostUserId);
    const session = room.auctionSession;

    if (!session || session.phase === 'COMPLETED' || (room.status !== 'LIVE' && room.status !== 'PAUSED')) {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    if (session.phase === 'POOL_PREVIEW') {
      throw new AppError(409, 'Please wait for the category pool preview to finish.', 'POOL_PREVIEW_ACTIVE');
    }

    const withFranchise = room.participants.filter((p) => p.franchise);
    const connectedFranchises = withFranchise.filter((p) => p.status === 'ACTIVE');
    const activeFranchises = (connectedFranchises.length > 0 ? connectedFranchises : withFranchise).map(
      (p) => p.franchise
    );
    const votes = await tx.categorySkipVote.findMany({
      where: {
        sessionId: session.id,
        category: session.currentCategory,
        franchiseId: { in: activeFranchises.map((f) => f.id) },
      },
    });

    if (votes.length < activeFranchises.length) {
      throw new AppError(
        409,
        'All active franchises must mark "Done with category" before skipping.',
        'SKIP_VOTES_INCOMPLETE'
      );
    }

    const skippedCategory = session.currentCategory;
    const now = new Date();

    // Only skip remaining PENDING lots in this category; NEVER corrupt or abort the active live lot.
    const skippedRes = await tx.auctionLot.updateMany({
      where: {
        sessionId: session.id,
        category: skippedCategory,
        status: 'PENDING',
      },
      data: {
        status: 'SKIPPED',
        resolvedAt: now,
      },
    });
    if (skippedRes.count > 0) {
      void incrementDailyMetrics({ lotsSkipped: skippedRes.count });
    }

    await tx.categorySkipVote.deleteMany({
      where: { sessionId: session.id, category: skippedCategory },
    });

    if (skippedRes.count === 0) {
      throw new AppError(
        409,
        'There are no remaining pending players left in this category to skip.',
        'NOTHING_TO_SKIP'
      );
    }

    const activeLotSuffix = session.currentLotId
      ? ' — current player will finish normally'
      : '';
    await addAuctionEvent(
      tx,
      session.id,
      `Skipped ${skippedRes.count} remaining player(s) in ${CATEGORY_LABELS[skippedCategory]}${activeLotSuffix}`
    );

    await tx.auctionSession.update({
      where: { id: session.id },
      data: { version: { increment: 1 } },
    });

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      state,
    };
  });

  broadcastUpdate(outcome.roomId, outcome.roomCode);
  return outcome.state;
}

/**
 * Shared cleanup helper when a host removes or a participant leaves during a LIVE/PAUSED auction.
 * IMPORTANT RULE: If the leaving/removed team holds the highest bid, KEEP that bid intact!
 * If nobody else bids, the player sells to that team. If someone else bids, the new bidder wins.
 */
export async function handleLiveParticipantRemovalTx(
  tx,
  room,
  targetUserId,
  _hostUserId,
  actionReason = 'was removed from the room'
) {
  const session = await tx.auctionSession.findUnique({ where: { roomId: room.id } });
  if (!session) return null;

  await acquireAuctionLock(tx, room.id);

  const participant = await tx.roomParticipant.findUnique({
    where: { roomId_userId: { roomId: room.id, userId: targetUserId } },
    include: { franchise: true },
  });
  if (!participant?.franchise) return null;

  const franchise = participant.franchise;

  await tx.categorySkipVote.deleteMany({
    where: { sessionId: session.id, franchiseId: franchise.id },
  });

  const isLeading = Boolean(
    session.currentLotId && session.highestBidderFranchiseId === franchise.id
  );

  await addAuctionEvent(
    tx,
    session.id,
    isLeading
      ? `${franchise.abbreviation} ${actionReason} — current bid stands until outbid`
      : `${franchise.abbreviation} ${actionReason}`,
    franchise
  );

  // Never auto-unpause or advance while paused.
  if (session.isPaused || room.status !== 'LIVE') {
    return null;
  }

  const remainingActiveParticipants = room.participants.filter(
    (p) =>
      p.userId !== targetUserId &&
      ACTIVE_PARTICIPANT_STATUSES.includes(p.status) &&
      p.franchise
  );

  const refreshedSession = await tx.auctionSession.findUnique({ where: { id: session.id } });
  const autoResolved = await tryResolveIfNoEligibleBiddersTx(
    tx,
    refreshedSession,
    room.id,
    remainingActiveParticipants,
    room.status
  );

  return autoResolved;
}

export async function initiateCloseVote(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureActiveMember(room, userId);

    if (room.status !== 'LIVE' && room.status !== 'PAUSED') {
      throw new AppError(
        409,
        'Close vote is only needed during a live or paused auction.',
        'INVALID_ROOM_STATE'
      );
    }

    const session = room.auctionSession;
    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }

    const now = await getDbNow(tx);
    if (session.closeVoteEndsAt && session.closeVoteEndsAt.getTime() > now.getTime()) {
      const state = await buildSerializedState(tx, room.id, userId);
      return { roomId: room.id, roomCode: room.roomCode, closed: false, alreadyActive: true, state };
    }

    const activeParticipants = room.participants.filter((p) => p.franchise);
    const totalEligible = activeParticipants.length;
    const yesUsers = [userId];
    const requiredYes = Math.floor(totalEligible / 2) + 1;

    // If somehow only 1 active owner remains, close immediately and clear close-vote state.
    if (yesUsers.length >= requiredYes) {
      await clearCloseVoteTx(tx, room.id);
      await tx.roomParticipant.updateMany({
        where: { roomId: room.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
      });
      await tx.room.update({
        where: { id: room.id },
        data: {
          status: 'CLOSED',
          completedAt: now,
          cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
        },
      });
      return { roomId: room.id, roomCode: room.roomCode, roomName: room.roomName, closed: true };
    }

    const endsAt = new Date(now.getTime() + CLOSE_VOTE_DURATION_MS);
    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        closeVoteEndsAt: endsAt,
        closeVoteInitiatedBy: userId,
        closeVoteYesUserIds: yesUsers,
        closeVoteNoUserIds: [],
        version: { increment: 1 },
      },
    });

    const initiator = room.participants.find((p) => p.userId === userId);
    await addAuctionEvent(
      tx,
      session.id,
      `Close-room vote started by ${initiator?.franchise?.abbreviation || initiator?.user?.username || 'owner'} (30s)`
    );

    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, closed: false, endsAt, state };
  });

  if (outcome.closed) {
    clearAuctionTimer(outcome.roomId);
    clearCloseVoteTimer(outcome.roomId);
    emitToRoom(outcome.roomId, 'room:closed', {
      roomCode: outcome.roomCode,
      roomName: outcome.roomName,
      reason: 'MAJORITY_VOTE',
    });
    return { closed: true };
  }

  if (outcome.endsAt) {
    scheduleCloseVoteExpiry(outcome.roomId, outcome.endsAt.getTime());
  }
  broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:closeVoteUpdated', {
    endsAt: outcome.endsAt ? outcome.endsAt.getTime() : null,
  });
  return outcome.state;
}

export async function castCloseVote(userId, rawIdentifier, approve) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureActiveMember(room, userId);

    const session = room.auctionSession;
    if (!session || (room.status !== 'LIVE' && room.status !== 'PAUSED')) {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }

    const now = await getDbNow(tx);
    if (!session.closeVoteEndsAt || session.closeVoteEndsAt.getTime() <= now.getTime()) {
      throw new AppError(409, 'There is no active close-room vote.', 'NO_ACTIVE_VOTE');
    }

    const withFranchise = room.participants.filter((p) => p.franchise);
    const connectedOwners = withFranchise.filter((p) => p.status === 'ACTIVE');
    const eligibleOwners = connectedOwners.length > 0 ? connectedOwners : withFranchise;
    const activeUserIds = new Set(eligibleOwners.map((p) => p.userId));
    const yesSet = new Set(
      (session.closeVoteYesUserIds || []).filter((id) => activeUserIds.has(id))
    );
    const noSet = new Set(
      (session.closeVoteNoUserIds || []).filter((id) => activeUserIds.has(id))
    );

    if (approve) {
      noSet.delete(userId);
      yesSet.add(userId);
    } else {
      yesSet.delete(userId);
      noSet.add(userId);
    }

    const totalEligible = activeUserIds.size;
    const requiredYes = Math.floor(totalEligible / 2) + 1;
    const maxPossibleYes = totalEligible - noSet.size;

    // >50% majority reached -> immediately close room!
    if (yesSet.size >= requiredYes) {
      await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          closeVoteEndsAt: null,
          closeVoteInitiatedBy: null,
          closeVoteYesUserIds: [],
          closeVoteNoUserIds: [],
          version: { increment: 1 },
        },
      });
      await tx.roomParticipant.updateMany({
        where: { roomId: room.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
      });
      await tx.room.update({
        where: { id: room.id },
        data: {
          status: 'CLOSED',
          completedAt: now,
          cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
        },
      });
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        roomName: room.roomName,
        result: 'CLOSED',
      };
    }

    // Majority mathematically impossible -> cancel vote and keep auction running!
    if (maxPossibleYes < requiredYes) {
      await tx.auctionSession.update({
        where: { id: session.id },
        data: {
          closeVoteEndsAt: null,
          closeVoteInitiatedBy: null,
          closeVoteYesUserIds: [],
          closeVoteNoUserIds: [],
          version: { increment: 1 },
        },
      });
      await addAuctionEvent(tx, session.id, 'Close-room vote rejected — auction continues');
      const state = await buildSerializedState(tx, room.id, userId);
      return { roomId: room.id, roomCode: room.roomCode, result: 'REJECTED', state };
    }

    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        closeVoteYesUserIds: [...yesSet],
        closeVoteNoUserIds: [...noSet],
        version: { increment: 1 },
      },
    });

    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, result: 'PENDING', state };
  });

  if (outcome.result === 'CLOSED') {
    clearAuctionTimer(outcome.roomId);
    emitToRoom(outcome.roomId, 'room:closed', {
      roomCode: outcome.roomCode,
      roomName: outcome.roomName,
      reason: 'MAJORITY_VOTE',
    });
    return { closed: true };
  }

  if (outcome.result === 'REJECTED') {
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:closeVoteResult', {
      approved: false,
      reason: 'MAJORITY_REJECTED',
    });
  } else {
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:closeVoteUpdated', {});
  }
  return outcome.state;
}

const closeVoteTimers = new Map();

export function clearCloseVoteTimer(roomId) {
  const existing = closeVoteTimers.get(roomId);
  if (existing) {
    clearTimeout(existing);
    closeVoteTimers.delete(roomId);
  }
}

async function expireCloseVote(roomId) {
  const outcome = await prisma.$transaction(async (tx) => {
    await acquireAuctionLock(tx, roomId);
    const sess = await tx.auctionSession.findUnique({
      where: { roomId },
      include: { room: { select: { id: true, roomCode: true, status: true } } },
    });
    if (!sess || !sess.closeVoteEndsAt) return null;
    const now = await getDbNow(tx);
    if (sess.closeVoteEndsAt.getTime() > now.getTime()) return null;

    await tx.auctionSession.update({
      where: { id: sess.id },
      data: {
        closeVoteEndsAt: null,
        closeVoteInitiatedBy: null,
        closeVoteYesUserIds: [],
        closeVoteNoUserIds: [],
        version: { increment: 1 },
      },
    });
    return {
      roomId: sess.room.id,
      roomCode: sess.room.roomCode,
      shouldNotify: sess.room.status === 'LIVE' || sess.room.status === 'PAUSED',
    };
  });

  if (outcome?.shouldNotify) {
    emitToRoom(outcome.roomId, 'auction:closeVoteResult', {
      roomCode: outcome.roomCode,
      approved: false,
      reason: 'EXPIRED',
    });
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:updated', {});
  }
}

function scheduleCloseVoteExpiry(roomId, endsAtMs) {
  clearCloseVoteTimer(roomId);
  const delayMs = Math.max(0, endsAtMs - Date.now() + 80);
  const timer = setTimeout(async () => {
    closeVoteTimers.delete(roomId);
    try {
      await expireCloseVote(roomId);
    } catch (err) {
      console.error(`[close-vote] failed expiring vote for room ${roomId}:`, err.message);
    }
  }, delayMs);
  timer.unref?.();
  closeVoteTimers.set(roomId, timer);
}

const hostVoteTimers = new Map();

export function clearHostVoteTimer(roomId) {
  const existing = hostVoteTimers.get(roomId);
  if (existing) {
    clearTimeout(existing);
    hostVoteTimers.delete(roomId);
  }
}

function scheduleHostVoteResolution(roomId, endsAtMs) {
  clearHostVoteTimer(roomId);
  const delayMs = Math.max(0, endsAtMs - Date.now() + 80);
  const timer = setTimeout(async () => {
    hostVoteTimers.delete(roomId);
    try {
      await resolveHostTransferVote(roomId);
    } catch (err) {
      console.error(`[host-vote] failed resolving vote for room ${roomId}:`, err.message);
    }
  }, delayMs);
  timer.unref?.();
  hostVoteTimers.set(roomId, timer);
}

/**
 * Resolves an expired 30-second AFK host-transfer vote.
 * Only non-host active owners are counted; majority YES transfers host, otherwise no change.
 */
export async function resolveHostTransferVote(roomId) {
  const outcome = await prisma.$transaction(async (tx) => {
    await acquireAuctionLock(tx, roomId);

    const room = await tx.room.findUnique({
      where: { id: roomId },
      include: {
        auctionSession: true,
        participants: {
          where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
          include: {
            user: { select: { id: true, username: true } },
            franchise: true,
          },
        },
      },
    });

    const session = room?.auctionSession;
    if (
      !room ||
      !session ||
      !session.hostVoteEndsAt ||
      (room.status !== 'LIVE' && room.status !== 'PAUSED')
    ) {
      return null;
    }

    const now = await getDbNow(tx);
    if (session.hostVoteEndsAt.getTime() > now.getTime() + 50) {
      return { rescheduleEndsAt: session.hostVoteEndsAt.getTime() };
    }

    const nonHostParticipants = room.participants.filter(
      (p) => p.franchise && p.userId !== room.hostUserId
    );
    const nonHostIds = new Set(nonHostParticipants.map((p) => p.userId));
    const yesCount = (session.hostVoteYesUserIds || []).filter((id) => nonHostIds.has(id)).length;
    const totalEligible = nonHostParticipants.length;
    const requiredYes = totalEligible > 0 ? Math.floor(totalEligible / 2) + 1 : 1;

    const targetParticipant = nonHostParticipants.find(
      (p) => p.userId === session.hostVoteTargetUserId
    );

    await clearHostVoteTx(tx, room.id);
    await tx.auctionSession.update({
      where: { id: session.id },
      data: { version: { increment: 1 } },
    });

    if (targetParticipant && totalEligible > 0 && yesCount >= requiredYes) {
      await tx.room.update({
        where: { id: room.id },
        data: { hostUserId: targetParticipant.userId },
      });
      await addAuctionEvent(
        tx,
        session.id,
        `30s elapsed — Host transferred to @${targetParticipant.user.username} (${yesCount}/${totalEligible} YES)`
      );
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        approved: true,
        newHost: {
          userId: targetParticipant.userId,
          username: targetParticipant.user.username,
        },
      };
    }

    await addAuctionEvent(
      tx,
      session.id,
      `30s elapsed — Host stays (${yesCount}/${totalEligible} YES)`
    );
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      approved: false,
      reason: 'EXPIRED_NO_MAJORITY',
    };
  });

  if (!outcome) return null;
  if (outcome.rescheduleEndsAt) {
    scheduleHostVoteResolution(roomId, outcome.rescheduleEndsAt);
    return null;
  }

  if (outcome.approved && outcome.newHost) {
    emitToRoom(outcome.roomId, 'room:hostTransferred', {
      roomCode: outcome.roomCode,
      newHostUserId: outcome.newHost.userId,
      newHostUsername: outcome.newHost.username,
      reason: 'MAJORITY_VOTE',
    });
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:hostTransferVoteResult', {
      approved: true,
      newHostUsername: outcome.newHost.username,
    });
  } else {
    broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:hostTransferVoteResult', {
      approved: false,
      reason: outcome.reason || 'EXPIRED',
    });
  }
  return outcome;
}

export async function initiateHostTransferVote(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureActiveMember(room, userId);

    if (room.status !== 'LIVE' && room.status !== 'PAUSED') {
      throw new AppError(
        409,
        'Host transfer vote is only available during a live or paused auction.',
        'INVALID_ROOM_STATE'
      );
    }

    if (room.hostUserId === userId) {
      throw new AppError(
        400,
        'You are already the host. Use "Make Host" in Host Controls to transfer directly.',
        'ALREADY_HOST'
      );
    }

    const session = room.auctionSession;
    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }

    const now = await getDbNow(tx);
    if (session.hostVoteEndsAt && session.hostVoteEndsAt.getTime() > now.getTime()) {
      const state = await buildSerializedState(tx, room.id, userId);
      return { roomId: room.id, roomCode: room.roomCode, alreadyActive: true, state };
    }

    if (session.hostVoteCooldownUntil && session.hostVoteCooldownUntil.getTime() > now.getTime()) {
      const waitSec = Math.ceil((session.hostVoteCooldownUntil.getTime() - now.getTime()) / 1000);
      throw new AppError(
        429,
        `Please wait ${waitSec}s before starting another host transfer vote.`,
        'HOST_VOTE_COOLDOWN'
      );
    }

    // Fair target selection: next active owner by lowest joinOrder (preferring connected ACTIVE owners).
    const candidates = room.participants
      .filter((p) => p.franchise && p.userId !== room.hostUserId)
      .sort((a, b) => {
        const aConn = a.status === 'ACTIVE' ? 0 : 1;
        const bConn = b.status === 'ACTIVE' ? 0 : 1;
        if (aConn !== bConn) return aConn - bConn;
        return a.joinOrder - b.joinOrder;
      });

    if (candidates.length === 0) {
      throw new AppError(409, 'No other active owner is available to become host.', 'NO_ELIGIBLE_HOST');
    }

    const target = candidates[0];
    const cooldownUntil = new Date(now.getTime() + HOST_VOTE_COOLDOWN_MS);
    const endsAt = new Date(now.getTime() + HOST_VOTE_DURATION_MS);

    // ALWAYS wait the full 30 seconds so the host has a chance to click "I'm Here"
    // and all non-host owners can cast YES / NO votes before deciding.
    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        hostVoteEndsAt: endsAt,
        hostVoteInitiatedBy: userId,
        hostVoteTargetUserId: target.userId,
        hostVoteYesUserIds: [userId],
        hostVoteNoUserIds: [],
        hostVoteCooldownUntil: cooldownUntil,
        version: { increment: 1 },
      },
    });

    await addAuctionEvent(
      tx,
      session.id,
      `Host transfer vote started (30s) — target: @${target.user.username}. Host can click "I'm Here" to cancel.`
    );
    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, endsAt, state };
  });

  if (outcome.endsAt) {
    scheduleHostVoteResolution(outcome.roomId, outcome.endsAt.getTime());
  }
  broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:hostTransferVoteUpdated', {});
  return outcome.state;
}

export async function confirmHostHere(hostUserId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureHost(room, hostUserId);

    const session = room.auctionSession;
    if (!session || (room.status !== 'LIVE' && room.status !== 'PAUSED')) {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    const now = await getDbNow(tx);
    if (!session.hostVoteEndsAt || session.hostVoteEndsAt.getTime() <= now.getTime()) {
      throw new AppError(409, 'There is no active host transfer vote.', 'NO_ACTIVE_HOST_VOTE');
    }

    await clearHostVoteTx(tx, room.id);
    await tx.auctionSession.update({
      where: { id: session.id },
      data: { version: { increment: 1 } },
    });
    await addAuctionEvent(
      tx,
      session.id,
      `Host @${room.host.username} confirmed "I'm Here" — host transfer vote cancelled`
    );

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return { roomId: room.id, roomCode: room.roomCode, state };
  });

  clearHostVoteTimer(outcome.roomId);
  broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:hostTransferVoteResult', {
    approved: false,
    reason: 'HOST_HERE',
  });
  return outcome.state;
}

export async function castHostTransferVote(userId, rawIdentifier, approve) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    ensureActiveMember(room, userId);

    if (room.hostUserId === userId) {
      throw new AppError(
        403,
        'As the current host, click "I\'m Here" to cancel the transfer vote.',
        'HOST_USE_IM_HERE'
      );
    }

    const session = room.auctionSession;
    if (!session || (room.status !== 'LIVE' && room.status !== 'PAUSED')) {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }

    const now = await getDbNow(tx);
    if (
      !session.hostVoteEndsAt ||
      session.hostVoteEndsAt.getTime() <= now.getTime() ||
      !session.hostVoteTargetUserId
    ) {
      throw new AppError(409, 'There is no active host transfer vote.', 'NO_ACTIVE_HOST_VOTE');
    }

    const nonHostUserIds = new Set(
      room.participants
        .filter((p) => p.franchise && p.userId !== room.hostUserId)
        .map((p) => p.userId)
    );
    const yesSet = new Set(
      (session.hostVoteYesUserIds || []).filter((id) => nonHostUserIds.has(id))
    );
    const noSet = new Set(
      (session.hostVoteNoUserIds || []).filter((id) => nonHostUserIds.has(id))
    );

    if (approve) {
      noSet.delete(userId);
      yesSet.add(userId);
    } else {
      yesSet.delete(userId);
      noSet.add(userId);
    }

    // Record vote only — decision is made strictly when the 30-second timer finishes!
    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        hostVoteYesUserIds: [...yesSet],
        hostVoteNoUserIds: [...noSet],
        version: { increment: 1 },
      },
    });
    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, state };
  });

  broadcastUpdate(outcome.roomId, outcome.roomCode, 'auction:hostTransferVoteUpdated', {});
  return outcome.state;
}

export async function removeLiveParticipant(hostUserId, rawIdentifier, targetUserId) {
  if (hostUserId === targetUserId) {
    throw new AppError(400, 'Host cannot remove themselves from the auction.', 'CANNOT_REMOVE_HOST');
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
    if (room.status !== 'LIVE' && room.status !== 'PAUSED') {
      throw new AppError(
        409,
        'Participants can only be removed from the auction while it is live or paused.',
        'INVALID_ROOM_STATE'
      );
    }
    ensureHost(room, hostUserId);

    const participant = room.participants.find((p) => p.userId === targetUserId);
    if (!participant) {
      throw new AppError(404, 'Active participant not found in this room.', 'PARTICIPANT_NOT_FOUND');
    }

    const updatedTimer = await handleLiveParticipantRemovalTx(tx, room, targetUserId, hostUserId);

    await tx.roomParticipant.update({
      where: { id: participant.id },
      data: {
        status: 'REMOVED',
        ready: false,
        removedAt: new Date(),
      },
    });

    // Re-read remaining active participants after the update inside the lock.
    const remainingCount = await tx.roomParticipant.count({
      where: {
        roomId: room.id,
        status: { in: ACTIVE_PARTICIPANT_STATUSES },
      },
    });
    if (remainingCount <= 1) {
      const now = new Date();
      await clearCloseVoteTx(tx, room.id);
      await tx.roomParticipant.updateMany({
        where: { roomId: room.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
      });
      await tx.room.update({
        where: { id: room.id },
        data: {
          status: 'CLOSED',
          completedAt: now,
          cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
        },
      });
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        roomName: room.roomName,
        soloClosed: true,
        updatedTimer: null,
        state: null,
      };
    }

    let hostVoteCleared = false;
    if (room.auctionSession?.hostVoteTargetUserId === targetUserId) {
      await clearHostVoteTx(tx, room.id);
      hostVoteCleared = true;
    }

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      soloClosed: false,
      hostVoteCleared,
      updatedTimer,
      state,
    };
  });

  if (outcome.soloClosed) {
    clearAuctionTimer(outcome.roomId);
    clearHostVoteTimer(outcome.roomId);
    emitToUser(targetUserId, 'room:participantRemoved', {
      roomCode: outcome.roomCode,
      roomName: outcome.roomName,
    });
    emitToRoom(outcome.roomId, 'room:soloClosed', {
      roomCode: outcome.roomCode,
      roomName: outcome.roomName,
      message: 'All other players left the auction. This room is now closed.',
    });
    return { soloClosed: true };
  }

  if (outcome.hostVoteCleared) {
    clearHostVoteTimer(outcome.roomId);
  }
  if (outcome.updatedTimer) {
    scheduleFromSession(
      outcome.roomId,
      outcome.updatedTimer.phaseEndsAt,
      outcome.updatedTimer.isPaused,
      outcome.updatedTimer.phase
    );
  }
  emitToUser(targetUserId, 'room:participantRemoved', {
    roomCode: outcome.roomCode,
    roomName: outcome.roomName,
  });
  broadcastUpdate(outcome.roomId, outcome.roomCode);
  return outcome.state;
}
