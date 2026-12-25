import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { emitToRoom } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { clearAuctionTimer } from '../auction/auction.scheduler.js';
import {
  BATTING_STYLE_LABELS,
  BOWLING_STYLE_LABELS,
  CATEGORY_LABELS,
  ROLE_LABELS,
  calculateAge,
  formatEnumLabel,
  getCountryFlagCode,
  getPlayerStatusLabel,
  getPlayerType,
  isIndianNationality,
  rupeesToCrores,
  splitPlayerName,
} from '../auction/auction.constants.js';
import { ACTIVE_PARTICIPANT_STATUSES } from '../rooms/rooms.constants.js';
import { isUuid, normalizeRoomIdentifier } from '../rooms/rooms.validation.js';

export const MIN_PLAYING_XI_PLAYERS = 15;
export const MAX_XI_OVERSEAS = 4;
const POST_AUCTION_STATUSES = ['COMPLETED', 'EVALUATING'];

const SHORT_ROLES = {
  BATTER: 'BAT',
  WICKETKEEPER: 'WK',
  ALL_ROUNDER: 'AR',
  FAST_BOWLER: 'PACE',
  SPINNER: 'SPIN',
};

const SHORT_STYLES = {
  RIGHT_HAND: 'RHB',
  LEFT_HAND: 'LHB',
  RIGHT_ARM_FAST: 'RAF',
  LEFT_ARM_FAST: 'LAF',
  RIGHT_ARM_FAST_MEDIUM: 'RFM',
  LEFT_ARM_FAST_MEDIUM: 'LFM',
  RIGHT_ARM_MEDIUM_FAST: 'RMF',
  LEFT_ARM_MEDIUM_FAST: 'LMF',
  RIGHT_ARM_MEDIUM: 'RM',
  LEFT_ARM_MEDIUM: 'LM',
  RIGHT_ARM_OFFBREAK: 'OB',
  LEFT_ARM_OFFBREAK: 'OB',
  RIGHT_ARM_LEG_BREAK: 'LB',
  LEFT_ARM_WRIST_SPIN: 'LWS',
  SLOW_LEFT_ARM_ORTHODOX: 'SLA',
};

const COUNTRY_ABBR = {
  india: 'IND',
  indian: 'IND',
  australia: 'AUS',
  england: 'ENG',
  'south africa': 'SA',
  'new zealand': 'NZ',
  afghanistan: 'AFG',
  'west indies': 'WI',
  'sri lanka': 'SL',
  pakistan: 'PAK',
  bangladesh: 'BAN',
  ireland: 'IRE',
  zimbabwe: 'ZIM',
  netherlands: 'NED',
  scotland: 'SCO',
  usa: 'USA',
  'united states': 'USA',
};

function squadLockKey(roomId) {
  const hash = crypto.createHash('sha256').update(`squad:${roomId}`).digest();
  return hash.readBigInt64BE(0);
}

async function acquireSquadLock(tx, roomId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${squadLockKey(roomId)})`;
}

function getShortCountry(nationality) {
  const norm = String(nationality || '').trim().toLowerCase();
  return COUNTRY_ABBR[norm] || String(nationality || 'INT').slice(0, 3).toUpperCase();
}

function serializeSquadEntry(entry) {
  const player = entry.player;
  const { firstName, lastName, initials } = splitPlayerName(player.fullName);
  const indian = isIndianNationality(player.nationality);
  const shortRole = SHORT_ROLES[player.primaryRole] || 'PLY';
  const batCode = SHORT_STYLES[player.battingStyle] || '';
  const bowlCode = SHORT_STYLES[player.bowlingStyle] || '';
  const isBowler = player.primaryRole === 'FAST_BOWLER' || player.primaryRole === 'SPINNER';
  const styleCode = isBowler ? bowlCode || batCode : batCode || bowlCode;
  const secondaryCode = isBowler ? batCode : bowlCode;
  const statusLabel = getPlayerStatusLabel(player);
  const countryAbbr = getShortCountry(player.nationality);
  const detailParts = [
    secondaryCode ? `${styleCode} · ${secondaryCode}` : styleCode,
    countryAbbr,
    statusLabel.toUpperCase(),
  ].filter(Boolean);

  return {
    id: entry.id,
    squadPlayerId: entry.id,
    playerId: player.id,
    lotId: entry.lotId,
    purchasePrice: entry.purchasePrice.toString(),
    purchasePriceCrores: rupeesToCrores(entry.purchasePrice),
    acquiredAt: entry.acquiredAt,
    fullName: player.fullName,
    firstName,
    lastName,
    initials,
    nationality: player.nationality,
    countryAbbr,
    flagCode: getCountryFlagCode(player.nationality),
    isIndian: indian,
    isOverseas: !indian,
    natBadge: indian ? 'IND' : 'OS',
    playerType: getPlayerType(player.nationality),
    dateOfBirth:
      player.dateOfBirth instanceof Date
        ? player.dateOfBirth.toISOString().slice(0, 10)
        : player.dateOfBirth,
    age: calculateAge(player.dateOfBirth),
    primaryRole: player.primaryRole,
    primaryRoleLabel: formatEnumLabel(player.primaryRole, ROLE_LABELS),
    shortRole,
    styleCode,
    secondaryRole: player.secondaryRole,
    secondaryRoleLabel: formatEnumLabel(player.secondaryRole, ROLE_LABELS),
    battingStyleLabel: formatEnumLabel(player.battingStyle, BATTING_STYLE_LABELS),
    bowlingStyleLabel: formatEnumLabel(player.bowlingStyle, BOWLING_STYLE_LABELS),
    category: player.category,
    categoryLabel: CATEGORY_LABELS[player.category] || player.category,
    statusLabel,
    basePriceCrores: rupeesToCrores(player.basePrice),
    photographKey: player.photographKey || null,
    metaLine: [player.nationality, statusLabel, secondaryCode].filter(Boolean).join(' · '),
    detailLine: detailParts.join(' · '),
  };
}

function serializeLockedPlayingXi(playingXi) {
  if (!playingXi || !playingXi.isLocked) return null;
  const slots = [...(playingXi.slots || [])]
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((slot) => ({
      slotNumber: slot.slotNumber,
      isCaptain: slot.isCaptain,
      isViceCaptain: slot.isViceCaptain,
      isWicketkeeper: slot.isWicketkeeper,
      player: serializeSquadEntry(slot.squadPlayer),
    }));

  const indCount = slots.filter((s) => s.player.isIndian).length;
  const osCount = slots.length - indCount;

  return {
    id: playingXi.id,
    isLocked: true,
    lockedAt: playingXi.lockedAt,
    indCount,
    osCount,
    captainPlayerId: playingXi.captainPlayerId,
    viceCaptainPlayerId: playingXi.viceCaptainPlayerId,
    wicketkeeperPlayerId: playingXi.wicketkeeperPlayerId,
    slots,
  };
}

async function findRoomForSquad(tx, rawIdentifier) {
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
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, fullName: true } },
          franchise: {
            include: {
              squadPlayers: {
                orderBy: { purchasePrice: 'desc' },
                include: { player: true },
              },
              playingXi: {
                include: {
                  slots: {
                    orderBy: { slotNumber: 'asc' },
                    include: {
                      squadPlayer: { include: { player: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!room) {
    throw new AppError(404, 'Auction room not found.', 'ROOM_NOT_FOUND');
  }
  return room;
}

function buildSquadStatePayload(room, viewerUserId) {
  const viewerParticipant = room.participants.find(
    (p) => p.userId === viewerUserId && p.status !== 'REMOVED'
  );
  if (!viewerParticipant) {
    throw new AppError(403, 'You are not a member of this room.', 'NOT_ROOM_MEMBER');
  }

  const isHost = room.hostUserId === viewerUserId;
  const franchiseParticipants = room.participants.filter(
    (p) => p.franchise && p.status !== 'REMOVED'
  );

  let lockedTeams = 0;
  let incompleteTeams = 0;
  let selectingTeams = 0;

  const franchises = franchiseParticipants.map((p) => {
    const f = p.franchise;
    const squadCount = f.squadPlayers.length;
    const isLocked = Boolean(f.playingXi?.isLocked);
    const hasMinimumPlayers = squadCount >= MIN_PLAYING_XI_PLAYERS;

    let status = 'SELECTING';
    if (!hasMinimumPlayers) {
      status = 'INCOMPLETE';
      incompleteTeams += 1;
    } else if (isLocked) {
      status = 'LOCKED';
      lockedTeams += 1;
    } else {
      selectingTeams += 1;
    }

    // STRICT PRIVACY: only expose Playing XI once that franchise has finalized/locked!
    const visiblePlayingXi = status === 'LOCKED' ? serializeLockedPlayingXi(f.playingXi) : null;

    return {
      id: f.id,
      userId: p.userId,
      username: p.user.username,
      fullName: p.user.fullName || p.user.username,
      isHost: p.userId === room.hostUserId,
      isYou: p.userId === viewerUserId,
      teamName: f.teamName,
      abbreviation: f.abbreviation,
      teamColour: f.teamColour,
      squadCount,
      overseasCount: f.overseasCount,
      initialPurseCrores: rupeesToCrores(f.initialPurse),
      remainingPurseCrores: rupeesToCrores(f.remainingPurse),
      spentCrores: rupeesToCrores(f.initialPurse - f.remainingPurse),
      hasMinimumPlayers,
      isXiLocked: status === 'LOCKED',
      status,
      playingXi: visiblePlayingXi,
    };
  });

  const viewerFranchiseObj = franchises.find((f) => f.isYou) || null;
  const viewerFranchiseRaw = viewerParticipant.franchise;
  const mySquad = viewerFranchiseRaw
    ? viewerFranchiseRaw.squadPlayers.map(serializeSquadEntry)
    : [];

  return {
    room: {
      id: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      hostUserId: room.hostUserId,
      hostUsername: room.host.username,
      isHost,
      aiEvaluationStarted: room.status === 'EVALUATING',
    },
    myFranchise: viewerFranchiseObj
      ? {
          id: viewerFranchiseObj.id,
          teamName: viewerFranchiseObj.teamName,
          abbreviation: viewerFranchiseObj.abbreviation,
          teamColour: viewerFranchiseObj.teamColour,
          squadCount: viewerFranchiseObj.squadCount,
          overseasCount: viewerFranchiseObj.overseasCount,
          initialPurseCrores: viewerFranchiseObj.initialPurseCrores,
          remainingPurseCrores: viewerFranchiseObj.remainingPurseCrores,
          spentCrores: viewerFranchiseObj.spentCrores,
          hasMinimumPlayers: viewerFranchiseObj.hasMinimumPlayers,
          isXiLocked: viewerFranchiseObj.isXiLocked,
          status: viewerFranchiseObj.status,
          canSelectXi: viewerFranchiseObj.hasMinimumPlayers && !viewerFranchiseObj.isXiLocked,
        }
      : null,
    mySquad,
    myPlayingXi: viewerFranchiseObj?.playingXi || null,
    franchises,
    stats: {
      totalTeams: franchises.length,
      lockedTeams,
      incompleteTeams,
      selectingTeams,
      allTeamsFinalized:
        franchises.length > 0 && lockedTeams === franchises.length,
      canBeginEvaluation:
        isHost &&
        room.status === 'COMPLETED' &&
        franchises.length > 0 &&
        selectingTeams === 0 &&
        incompleteTeams === 0 &&
        lockedTeams === franchises.length,
    },
  };
}

export async function getSquadState(userId, rawIdentifier) {
  return prisma.$transaction(async (tx) => {
    const room = await findRoomForSquad(tx, rawIdentifier);
    if (!POST_AUCTION_STATUSES.includes(room.status)) {
      throw new AppError(
        409,
        'Playing XI selection opens once the auction is completed.',
        'AUCTION_NOT_COMPLETED'
      );
    }
    return buildSquadStatePayload(room, userId);
  });
}

export async function lockPlayingXi(userId, rawIdentifier, payload) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);

    const room = await findRoomForSquad(tx, roomRef.id);
    if (room.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'Playing XI can only be locked after the auction completes and before evaluation begins.',
        'INVALID_ROOM_STATE'
      );
    }

    const participant = room.participants.find(
      (p) => p.userId === userId && p.status !== 'REMOVED'
    );
    if (!participant || !participant.franchise) {
      throw new AppError(403, 'You do not have an active franchise in this room.', 'NOT_ROOM_MEMBER');
    }

    const franchise = participant.franchise;
    if (franchise.playingXi?.isLocked) {
      throw new AppError(409, 'Your Playing XI is already locked.', 'XI_ALREADY_LOCKED');
    }

    if (franchise.squadPlayers.length < MIN_PLAYING_XI_PLAYERS) {
      throw new AppError(
        409,
        `Your franchise has only ${franchise.squadPlayers.length} players. Minimum ${MIN_PLAYING_XI_PLAYERS} players are required to select a Playing XI.`,
        'INSUFFICIENT_PLAYERS'
      );
    }

    const squadById = new Map(franchise.squadPlayers.map((sp) => [sp.id, sp]));
    const selectedEntries = payload.slots.map((id) => {
      const found = squadById.get(id);
      if (!found) {
        throw new AppError(
          400,
          'One or more selected players do not belong to your franchise.',
          'INVALID_SQUAD_PLAYER'
        );
      }
      return found;
    });

    const overseasCount = selectedEntries.filter(
      (sp) => !isIndianNationality(sp.player.nationality)
    ).length;
    if (overseasCount > MAX_XI_OVERSEAS) {
      throw new AppError(
        400,
        `Maximum ${MAX_XI_OVERSEAS} overseas players are allowed in the Playing XI (selected ${overseasCount}).`,
        'OVERSEAS_LIMIT_EXCEEDED'
      );
    }

    const captainEntry = squadById.get(payload.captainSquadPlayerId);
    const vcEntry = squadById.get(payload.viceCaptainSquadPlayerId);
    const wkEntry = squadById.get(payload.wicketkeeperSquadPlayerId);

    const isEligibleWk =
      wkEntry.player.primaryRole === 'WICKETKEEPER' ||
      wkEntry.player.secondaryRole === 'WICKETKEEPER';
    if (!isEligibleWk) {
      throw new AppError(
        400,
        `${wkEntry.player.fullName} is not a wicketkeeper. Please assign WK to a player with the Wicketkeeper role.`,
        'INVALID_WICKETKEEPER'
      );
    }

    const xi = await tx.playingXi.create({
      data: {
        roomId: room.id,
        franchiseId: franchise.id,
        captainPlayerId: captainEntry.playerId,
        viceCaptainPlayerId: vcEntry.playerId,
        wicketkeeperPlayerId: wkEntry.playerId,
        isLocked: true,
        slots: {
          create: selectedEntries.map((entry, idx) => ({
            slotNumber: idx + 1,
            squadPlayerId: entry.id,
            playerId: entry.playerId,
            isCaptain: entry.id === captainEntry.id,
            isViceCaptain: entry.id === vcEntry.id,
            isWicketkeeper: entry.id === wkEntry.id,
          })),
        },
      },
    });

    const refreshed = await findRoomForSquad(tx, room.id);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      xiId: xi.id,
      state: buildSquadStatePayload(refreshed, userId),
    };
  });

  emitToRoom(outcome.roomId, 'squad:updated', {
    roomCode: outcome.roomCode,
    timestamp: Date.now(),
  });
  return outcome.state;
}

export async function beginAiEvaluation(hostUserId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);

    const room = await findRoomForSquad(tx, roomRef.id);
    if (room.hostUserId !== hostUserId) {
      throw new AppError(403, 'Only the room host can begin AI evaluation.', 'HOST_ONLY');
    }

    if (room.status === 'EVALUATING') {
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        state: buildSquadStatePayload(room, hostUserId),
      };
    }

    if (room.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'AI evaluation can only start after the auction completes.',
        'INVALID_ROOM_STATE'
      );
    }

    const activeState = buildSquadStatePayload(room, hostUserId);
    if (activeState.stats.incompleteTeams > 0) {
      throw new AppError(
        409,
        `Cannot begin AI evaluation while ${activeState.stats.incompleteTeams} team(s) have fewer than ${MIN_PLAYING_XI_PLAYERS} players.`,
        'INCOMPLETE_TEAMS'
      );
    }
    if (activeState.stats.selectingTeams > 0) {
      throw new AppError(
        409,
        `Waiting for ${activeState.stats.selectingTeams} team(s) to lock their Playing XI.`,
        'TEAMS_STILL_SELECTING'
      );
    }

    await tx.room.update({
      where: { id: room.id },
      data: { status: 'EVALUATING' },
    });

    const refreshed = await findRoomForSquad(tx, room.id);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      state: buildSquadStatePayload(refreshed, hostUserId),
    };
  });

  emitToRoom(outcome.roomId, 'squad:evaluationStarted', {
    roomCode: outcome.roomCode,
    timestamp: Date.now(),
  });
  return outcome.state;
}

/**
 * Post-auction exit to dashboard.
 * ONLY deletes room & all related auction/game data if:
 *   1) room.status is COMPLETED or EVALUATING (NEVER while WAITING / READY / LIVE / PAUSED), AND
 *   2) ALL participants have now left to dashboard (0 remaining).
 */
export async function leavePostAuctionRoom(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);

    const room = await findRoomForSquad(tx, roomRef.id);
    if (!POST_AUCTION_STATUSES.includes(room.status)) {
      throw new AppError(
        409,
        'This endpoint is only for exiting a completed auction.',
        'AUCTION_NOT_COMPLETED'
      );
    }

    const participant = room.participants.find((p) => p.userId === userId);
    if (participant && participant.status !== 'REMOVED') {
      await tx.roomParticipant.update({
        where: { id: participant.id },
        data: {
          status: 'LEFT',
          ready: false,
          leftPostAuctionAt: new Date(),
        },
      });
    }

    const remainingActive = await tx.roomParticipant.count({
      where: {
        roomId: room.id,
        status: { in: ACTIVE_PARTICIPANT_STATUSES },
        leftPostAuctionAt: null,
      },
    });

    if (remainingActive === 0) {
      // Safe cascade wipe: deletes room, auction, lots, bids, withdrawals, skip votes, squad players, events, Playing XIs, franchises, join requests, participants.
      // Preserves users, refresh_sessions, and players tables 100%.
      await tx.room.delete({ where: { id: room.id } });
      return { roomId: room.id, roomCode: room.roomCode, deleted: true, remainingActive: 0 };
    }

    return { roomId: room.id, roomCode: room.roomCode, deleted: false, remainingActive };
  });

  if (outcome.deleted) {
    clearAuctionTimer(outcome.roomId);
  }
  return outcome;
}
