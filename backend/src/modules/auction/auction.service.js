import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { emitToRoom, emitToUser } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { ACTIVE_PARTICIPANT_STATUSES } from '../rooms/rooms.constants.js';
import { isUuid, normalizeRoomIdentifier } from '../rooms/rooms.validation.js';
import {
  BATTING_STYLE_LABELS,
  BIDDING_DURATION_MS,
  BOWLING_STYLE_LABELS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  FIRST_INTRO_DURATION_MS,
  HAMMER_DURATION_MS,
  INTRO_DURATION_MS,
  MAX_OVERSEAS,
  MAX_SQUAD_SIZE,
  MIN_PLAYER_RESERVE_RUPEES,
  MIN_SQUAD_FOR_RESERVE,
  REVEAL_DURATION_MS,
  ROLE_LABELS,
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
  shuffleCrypto,
  splitPlayerName,
} from './auction.constants.js';
import { clearAuctionTimer, scheduleAuctionTimer } from './auction.scheduler.js';

const SESSION_INCLUDE = {
  room: {
    include: {
      host: {
        select: { id: true, username: true, fullName: true },
      },
      participants: {
        where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, fullName: true } },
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

function roomLockKey(roomId) {
  const hash = crypto.createHash('sha256').update(`auction:${roomId}`).digest();
  return hash.readBigInt64BE(0);
}

async function acquireAuctionLock(tx, roomId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${roomLockKey(roomId)})`;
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
      host: { select: { id: true, username: true, fullName: true } },
      participants: {
        where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, fullName: true } },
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
  const remainingSlotsAfterBuy = Math.max(0, MIN_SQUAD_FOR_RESERVE - franchise.squadCount - 1);
  const reserveNeeded = BigInt(remainingSlotsAfterBuy) * MIN_PLAYER_RESERVE_RUPEES;
  if (franchise.remainingPurse - nextBidRupees < reserveNeeded) {
    return `You must keep enough purse to reach ${MIN_SQUAD_FOR_RESERVE} players.`;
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

async function pickNextPendingLot(tx, sessionId, fromCategoryIndex = 0) {
  for (let idx = fromCategoryIndex; idx < CATEGORY_ORDER.length; idx += 1) {
    const category = CATEGORY_ORDER[idx];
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
                include: { user: { select: { id: true, username: true, fullName: true } } },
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

  const highestBidderParticipant = session.highestBidderFranchiseId
    ? activeParticipants.find((p) => p.franchise.id === session.highestBidderFranchiseId)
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

  const serializedFranchises = activeParticipants.map((p) => {
    const f = p.franchise;
    return {
      id: f.id,
      userId: p.userId,
      username: p.user.username,
      fullName: p.user.fullName || p.user.username,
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
      highestBidder: highestBidderParticipant
        ? {
            id: highestBidderParticipant.franchise.id,
            userId: highestBidderParticipant.userId,
            username: highestBidderParticipant.user.username,
            teamName: highestBidderParticipant.franchise.teamName,
            abbreviation: highestBidderParticipant.franchise.abbreviation,
            teamColour: highestBidderParticipant.franchise.teamColour,
          }
        : null,
      bidCount: session.bidCount,
      version: session.version,
      skipVotesCount,
      activeFranchiseCount,
      canSkipCategory:
        activeFranchiseCount > 0 &&
        skipVotesCount === activeFranchiseCount &&
        session.phase !== 'COMPLETED',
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
export async function initializeAuctionSession(tx, roomId, startsAtMs = Date.now() + START_COUNTDOWN_MS) {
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

  // Group players by category and shuffle randomly within each category
  const orderedLots = [];
  let lotNumber = 1;
  let firstCategory = null;
  let firstCategoryIndex = 0;

  CATEGORY_ORDER.forEach((category, categoryOrder) => {
    const categoryPlayers = shuffleCrypto(allPlayers.filter((p) => p.category === category));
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
      phase: 'INTRO',
      isPaused: false,
      phaseEndsAt: new Date(startsAtMs + FIRST_INTRO_DURATION_MS),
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
      status: spec.lotNumber === firstLotSpec.lotNumber ? 'ACTIVE' : 'PENDING',
      basePrice: spec.basePrice,
      startedAt: spec.lotNumber === firstLotSpec.lotNumber ? new Date(startsAtMs) : null,
    })),
  });

  const firstLot = await tx.auctionLot.findUnique({
    where: {
      sessionId_playerId: {
        sessionId: session.id,
        playerId: firstLotSpec.playerId,
      },
    },
  });

  const updatedSession = await tx.auctionSession.update({
    where: { id: session.id },
    data: { currentLotId: firstLot.id },
  });

  await addAuctionEvent(
    tx,
    session.id,
    `${firstLotSpec.player.fullName} enters the arena (${CATEGORY_LABELS[firstCategory]})`
  );

  return updatedSession;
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
        room: { select: { id: true, roomCode: true, status: true } },
      },
    });

    if (!session || session.isPaused || session.phase === 'COMPLETED') {
      return null;
    }
    if (session.room.status !== 'LIVE') {
      return null;
    }
    // Guard against stale timers firing early
    if (session.phaseEndsAt && Date.now() + 80 < session.phaseEndsAt.getTime()) {
      return {
        rescheduleOnly: true,
        roomId,
        phaseEndsAt: session.phaseEndsAt,
        isPaused: session.isPaused,
        phase: session.phase,
      };
    }

    const now = new Date();

    if (session.phase === 'INTRO') {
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
      return {
        roomId,
        roomCode: session.room.roomCode,
        phase: updated.phase,
        phaseEndsAt: updated.phaseEndsAt,
        isPaused: false,
      };
    }

    if (session.phase === 'BIDDING') {
      const lot = session.currentLotId
        ? await tx.auctionLot.findUnique({
            where: { id: session.currentLotId },
            include: { player: true },
          })
        : null;

      if (!lot) {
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
      const nextPick = await pickNextPendingLot(tx, session.id, session.categoryIndex);
      if (!nextPick) {
        await tx.auctionSession.update({
          where: { id: session.id },
          data: {
            phase: 'COMPLETED',
            currentLotId: null,
            currentBidAmount: null,
            highestBidderFranchiseId: null,
            highestBidderUserId: null,
            bidCount: 0,
            phaseEndsAt: null,
            pausedRemainingMs: null,
            version: { increment: 1 },
          },
        });
        await tx.room.update({
          where: { id: roomId },
          data: {
            status: 'COMPLETED',
            completedAt: now,
          },
        });
        await addAuctionEvent(tx, session.id, 'Auction completed — all categories done!');
        return {
          roomId,
          roomCode: session.room.roomCode,
          phase: 'COMPLETED',
          phaseEndsAt: null,
          isPaused: false,
        };
      }

      const categoryChanged = nextPick.category !== session.currentCategory;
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
      phase: { in: ['INTRO', 'BIDDING', 'HAMMER', 'REVEAL'] },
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

    const endsAt = new Date(Date.now() + BIDDING_DURATION_MS);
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

    // If all other active teams already withdrew before this bid, immediately sell to this bidder!
    const activeFranchiseIds = room.participants
      .filter((p) => p.franchise)
      .map((p) => p.franchise.id);
    const autoSold = await tryUnsoldIfAllWithdrewTx(
      tx,
      updatedSession,
      room.id,
      activeFranchiseIds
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

async function tryUnsoldIfAllWithdrewTx(tx, session, roomId, activeFranchiseIds) {
  if (
    !session ||
    session.phase !== 'BIDDING' ||
    !session.currentLotId ||
    activeFranchiseIds.length === 0
  ) {
    return null;
  }

  const leadingFranchiseId = session.highestBidderFranchiseId;
  const hasActiveLeader = Boolean(
    leadingFranchiseId &&
      session.currentBidAmount !== null &&
      activeFranchiseIds.includes(leadingFranchiseId)
  );

  // If someone leads, check whether ALL OTHER active franchises have withdrawn.
  // If nobody leads, check whether ALL active franchises have withdrawn.
  const requiredWithdrawals = hasActiveLeader
    ? activeFranchiseIds.filter((id) => id !== leadingFranchiseId)
    : activeFranchiseIds;

  if (requiredWithdrawals.length > 0) {
    const withdrawalsCount = await tx.lotWithdrawal.count({
      where: {
        lotId: session.currentLotId,
        franchiseId: { in: requiredWithdrawals },
      },
    });
    if (withdrawalsCount < requiredWithdrawals.length) {
      return null;
    }
  } else if (!hasActiveLeader) {
    return null;
  }

  const lot = await tx.auctionLot.findUnique({
    where: { id: session.currentLotId },
    include: { player: true },
  });
  if (!lot) return null;

  const now = new Date();

  if (hasActiveLeader) {
    // Immediate SOLD to the sole remaining leading bidder!
    const winner = await tx.franchise.findUnique({
      where: { id: leadingFranchiseId },
    });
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

    const { lastName } = splitPlayerName(lot.player.fullName);
    await addAuctionEvent(
      tx,
      session.id,
      `All other teams withdrew — ${winner?.abbreviation || 'TEAM'} wins ${lastName || lot.player.fullName} for ${formatCrores(session.currentBidAmount)} Cr`,
      winner
    );
  } else {
    // Immediate UNSOLD when all teams withdrew with no bids
    await tx.auctionLot.update({
      where: { id: lot.id },
      data: {
        status: 'UNSOLD',
        resolvedAt: now,
      },
    });

    await addAuctionEvent(
      tx,
      session.id,
      `All teams withdrew — ${lot.player.fullName} goes unsold`
    );
  }

  const endsAt = new Date(now.getTime() + HAMMER_DURATION_MS);
  await tx.auctionSession.update({
    where: { id: session.id },
    data: {
      phase: 'HAMMER',
      phaseEndsAt: endsAt,
      isPaused: false,
      pausedRemainingMs: null,
      version: { increment: 1 },
    },
  });

  await tx.room.update({
    where: { id: roomId },
    data: { status: 'LIVE' },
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

    if (!session || session.phase !== 'BIDDING' || !session.currentLotId) {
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

    const activeFranchiseIds = room.participants
      .filter((p) => p.franchise)
      .map((p) => p.franchise.id);
    const autoUnsold = await tryUnsoldIfAllWithdrewTx(tx, session, room.id, activeFranchiseIds);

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

    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }
    if (!franchise) {
      throw new AppError(409, 'Your franchise is not ready.', 'FRANCHISE_REQUIRED');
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

    if (existing) {
      await tx.categorySkipVote.delete({ where: { id: existing.id } });
      await addAuctionEvent(tx, session.id, `${franchise.abbreviation} is active again`, franchise);
    } else {
      await tx.categorySkipVote.create({
        data: {
          sessionId: session.id,
          category: session.currentCategory,
          franchiseId: franchise.id,
          userId,
        },
      });
      await addAuctionEvent(
        tx,
        session.id,
        `${franchise.abbreviation} is done with this category`,
        franchise
      );
    }

    const state = await buildSerializedState(tx, room.id, userId);
    return { roomId: room.id, roomCode: room.roomCode, state };
  });

  broadcastUpdate(outcome.roomId, outcome.roomCode);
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
      if (sort === 'age') return (a.player.dateOfBirth < b.player.dateOfBirth ? 1 : -1) * mult;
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

    if (!session || session.phase === 'COMPLETED') {
      throw new AppError(409, 'Auction is not active.', 'AUCTION_NOT_LIVE');
    }

    const activeFranchises = room.participants.filter((p) => p.franchise).map((p) => p.franchise);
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

    await tx.auctionLot.updateMany({
      where: {
        sessionId: session.id,
        category: skippedCategory,
        status: { in: ['PENDING', 'ACTIVE'] },
      },
      data: {
        status: 'SKIPPED',
        resolvedAt: now,
      },
    });

    await tx.categorySkipVote.deleteMany({
      where: { sessionId: session.id, category: skippedCategory },
    });

    await addAuctionEvent(tx, session.id, `${CATEGORY_LABELS[skippedCategory]} category skipped`);

    const nextPick = await pickNextPendingLot(tx, session.id, session.categoryIndex + 1);
    if (!nextPick) {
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
          version: { increment: 1 },
        },
      });
      await tx.room.update({
        where: { id: room.id },
        data: { status: 'COMPLETED', completedAt: now },
      });
      await addAuctionEvent(tx, session.id, 'Auction completed — all categories done!');
      const state = await buildSerializedState(tx, room.id, hostUserId);
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        phase: 'COMPLETED',
        phaseEndsAt: null,
        state,
      };
    }

    await tx.auctionLot.update({
      where: { id: nextPick.lot.id },
      data: { status: 'ACTIVE', startedAt: now },
    });

    const endsAt = new Date(now.getTime() + INTRO_DURATION_MS);
    await tx.auctionSession.update({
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
    await addAuctionEvent(
      tx,
      session.id,
      `Category: ${CATEGORY_LABELS[nextPick.category]} • ${nextPick.lot.player.fullName} is in the tunnel`
    );

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      phase: 'INTRO',
      phaseEndsAt: endsAt,
      state,
    };
  });

  scheduleFromSession(outcome.roomId, outcome.phaseEndsAt, false, outcome.phase);
  broadcastUpdate(outcome.roomId, outcome.roomCode);
  return outcome.state;
}

/**
 * Shared cleanup helper when a host removes a participant during a LIVE/PAUSED auction.
 */
export async function handleLiveParticipantRemovalTx(tx, room, targetUserId, hostUserId) {
  const session = await tx.auctionSession.findUnique({ where: { roomId: room.id } });
  if (!session) return null;

  await acquireAuctionLock(tx, room.id);

  const participant = await tx.roomParticipant.findUnique({
    where: { roomId_userId: { roomId: room.id, userId: targetUserId } },
    include: { franchise: true },
  });
  if (!participant?.franchise) return null;

  const franchise = participant.franchise;
  const now = new Date();

  await tx.categorySkipVote.deleteMany({
    where: { sessionId: session.id, franchiseId: franchise.id },
  });

  let updatedTimer = null;

  if (session.currentLotId && session.highestBidderFranchiseId === franchise.id && session.phase === 'BIDDING') {
    await tx.auctionBid.updateMany({
      where: {
        lotId: session.currentLotId,
        franchiseId: franchise.id,
        isCancelled: false,
      },
      data: { isCancelled: true },
    });

    const activeUserIds = room.participants
      .filter((p) => p.userId !== targetUserId && ACTIVE_PARTICIPANT_STATUSES.includes(p.status))
      .map((p) => p.userId);

    const fallbackBid = await tx.auctionBid.findFirst({
      where: {
        lotId: session.currentLotId,
        isCancelled: false,
        userId: { in: activeUserIds },
      },
      orderBy: { createdAt: 'desc' },
    });

    const endsAt = session.isPaused ? null : new Date(now.getTime() + BIDDING_DURATION_MS);
    await tx.auctionSession.update({
      where: { id: session.id },
      data: {
        currentBidAmount: fallbackBid ? fallbackBid.amount : null,
        highestBidderFranchiseId: fallbackBid ? fallbackBid.franchiseId : null,
        highestBidderUserId: fallbackBid ? fallbackBid.userId : null,
        phaseEndsAt: endsAt,
        pausedRemainingMs: session.isPaused ? BIDDING_DURATION_MS : null,
        version: { increment: 1 },
      },
    });
    updatedTimer = { phase: session.phase, phaseEndsAt: endsAt, isPaused: session.isPaused };
  }

  await addAuctionEvent(
    tx,
    session.id,
    `${franchise.abbreviation} was removed from the room`,
    franchise
  );

  // If removing this participant leaves only withdrawn teams with no highest bid, immediately mark UNSOLD.
  const remainingFranchiseIds = room.participants
    .filter(
      (p) =>
        p.userId !== targetUserId &&
        ACTIVE_PARTICIPANT_STATUSES.includes(p.status) &&
        p.franchise
    )
    .map((p) => p.franchise.id);

  const refreshedSession = await tx.auctionSession.findUnique({ where: { id: session.id } });
  const autoUnsold = await tryUnsoldIfAllWithdrewTx(
    tx,
    refreshedSession,
    room.id,
    remainingFranchiseIds
  );

  return autoUnsold || updatedTimer;
}

export async function removeLiveParticipant(hostUserId, rawIdentifier, targetUserId) {
  if (hostUserId === targetUserId) {
    throw new AppError(400, 'Host cannot remove themselves from the auction.', 'CANNOT_REMOVE_HOST');
  }

  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForAuction(tx, rawIdentifier);
    await acquireAuctionLock(tx, roomRef.id);

    const room = await findRoomForAuction(tx, roomRef.id);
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

    const state = await buildSerializedState(tx, room.id, hostUserId);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      updatedTimer,
      state,
    };
  });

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
