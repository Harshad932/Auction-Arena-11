import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { emitToRoom } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import { formatUserFullName } from '../../utils/userName.js';
import { acquireRoomLock } from '../../utils/roomLock.js';
import {
  BATTING_STYLE_LABELS,
  BOWLING_STYLE_LABELS,
  CATEGORY_LABELS,
  PLAYING_XI_DEADLINE_MS,
  ROLE_LABELS,
  ROOM_CLEANUP_GRACE_MS,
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
import { RUBRIC_MAX, evaluateLockedTeams } from './aiEvaluation.engine.js';
import { incrementDailyMetrics } from '../analytics/analytics.service.js';

export const MIN_PLAYING_XI_PLAYERS = 15;
export const MAX_XI_OVERSEAS = 4;
const POST_AUCTION_STATUSES = ['COMPLETED', 'EVALUATING'];
const activeEvaluationRooms = new Set();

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

export async function acquireSquadLock(tx, roomId) {
  await acquireRoomLock(tx, roomId);
}

function isActiveSquadParticipant(participant) {
  return (
    Boolean(participant) &&
    ACTIVE_PARTICIPANT_STATUSES.includes(participant.status) &&
    !participant.leftPostAuctionAt
  );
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
      aiEvaluation: true,
      host: { select: { id: true, username: true, firstName: true, lastName: true } },
      participants: {
        orderBy: { joinOrder: 'asc' },
        include: {
          user: { select: { id: true, username: true, firstName: true, lastName: true } },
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

function serializeAiEvaluation(room) {
  const evalRow = room.aiEvaluation;
  if (!evalRow) return null;
  return {
    id: evalRow.id,
    status: evalRow.status,
    provider: evalRow.provider || null,
    model: evalRow.model || null,
    isDirectWinner: evalRow.provider === 'direct',
    rubricMax: RUBRIC_MAX,
    rankings: Array.isArray(evalRow.rankings) ? evalRow.rankings : [],
    excludedTeams: Array.isArray(evalRow.excludedTeams) ? evalRow.excludedTeams : [],
    startedAt: evalRow.startedAt ? evalRow.startedAt.getTime() : null,
    completedAt: evalRow.completedAt ? evalRow.completedAt.getTime() : null,
  };
}

function buildDirectWinnerPayload(soleTeam) {
  return [
    {
      rank: 1,
      franchiseId: soleTeam.franchiseId,
      teamName: soleTeam.teamName,
      abbreviation: soleTeam.abbreviation,
      teamColour: soleTeam.teamColour,
      isDirectWinner: true,
      totalScore: null,
      subScores: null,
      reason: 'Only qualified franchise with a locked Playing XI — declared Champion directly.',
    },
  ];
}

function extractEvaluationInputs(room) {
  const franchiseParticipants = (room.participants || []).filter(
    (p) => p.franchise && p.status !== 'REMOVED'
  );
  const eligibleTeams = [];
  const excludedTeams = [];

  for (const p of franchiseParticipants) {
    const f = p.franchise;
    const squadCount = f.squadPlayers.length;
    const isLocked = Boolean(f.playingXi?.isLocked);
    const hasMinimumPlayers = squadCount >= MIN_PLAYING_XI_PLAYERS;

    if (!hasMinimumPlayers) {
      excludedTeams.push({
        franchiseId: f.id,
        teamName: f.teamName,
        abbreviation: f.abbreviation,
        teamColour: f.teamColour,
        reason: 'DISQUALIFIED',
        label: 'Disqualified (<15 players)',
      });
      continue;
    }

    if (!isLocked) {
      excludedTeams.push({
        franchiseId: f.id,
        teamName: f.teamName,
        abbreviation: f.abbreviation,
        teamColour: f.teamColour,
        reason: 'FORFEITED',
        label: 'Forfeited (XI not locked)',
      });
      continue;
    }

    const slots = [...(f.playingXi.slots || [])]
      .sort((a, b) => a.slotNumber - b.slotNumber)
      .map((slot) => {
        const player = slot.squadPlayer.player;
        return {
          slotNumber: slot.slotNumber,
          playerId: player.id,
          fullName: player.fullName,
          nationality: player.nationality,
          age: calculateAge(player.dateOfBirth),
          category: player.category || null,
          emerging: Boolean(player.emerging),
          uncapped: Boolean(player.uncapped),
          primaryRole: player.primaryRole,
          secondaryRole: player.secondaryRole || null,
          battingStyle: player.battingStyle || null,
          bowlingStyle: player.bowlingStyle || null,
          isCaptain: slot.isCaptain,
          isViceCaptain: slot.isViceCaptain,
          isWicketkeeper: slot.isWicketkeeper,
        };
      });

    eligibleTeams.push({
      franchiseId: f.id,
      teamName: f.teamName,
      abbreviation: f.abbreviation,
      teamColour: f.teamColour,
      slots,
    });
  }

  return { eligibleTeams, excludedTeams };
}

function buildAuctionInsights(room) {
  const soldEntries = [];
  const activeFranchises = (room.participants || [])
    .filter((p) => p.franchise && p.status !== 'REMOVED')
    .map((p) => p.franchise);

  for (const f of activeFranchises) {
    for (const sp of f.squadPlayers || []) {
      soldEntries.push({
        entry: sp,
        franchise: f,
        price: BigInt(sp.purchasePrice),
        acquiredMs: sp.acquiredAt instanceof Date ? sp.acquiredAt.getTime() : 0,
      });
    }
  }

  soldEntries.sort((a, b) => {
    if (b.price !== a.price) return b.price > a.price ? 1 : -1;
    if (a.acquiredMs !== b.acquiredMs) return a.acquiredMs - b.acquiredMs;
    return a.entry.player.fullName.localeCompare(b.entry.player.fullName);
  });

  const formatTopBuy = (item) => {
    if (!item) return null;
    const player = serializeSquadEntry(item.entry);
    return {
      player,
      purchasePrice: item.price.toString(),
      purchasePriceCrores: rupeesToCrores(item.price),
      franchise: {
        id: item.franchise.id,
        teamName: item.franchise.teamName,
        abbreviation: item.franchise.abbreviation,
        teamColour: item.franchise.teamColour,
      },
    };
  };

  const ROLE_INSIGHT_ORDER = [
    { key: 'BATTER', label: 'Highest Sold Batter' },
    { key: 'ALL_ROUNDER', label: 'Highest Sold All-Rounder' },
    { key: 'WICKETKEEPER', label: 'Highest Sold Wicketkeeper' },
    { key: 'FAST_BOWLER', label: 'Highest Sold Fast Bowler' },
    { key: 'SPINNER', label: 'Highest Sold Spinner' },
  ];

  const byRole = ROLE_INSIGHT_ORDER.map(({ key, label }) => ({
    role: key,
    label,
    leader: formatTopBuy(soldEntries.find((s) => s.entry.player.primaryRole === key) || null),
  }));

  const totalSpentBigInt = soldEntries.reduce((sum, s) => sum + s.price, 0n);
  const totalSold = soldEntries.length;

  return {
    totalPlayersSold: totalSold,
    totalSpentCrores: rupeesToCrores(totalSpentBigInt),
    averagePriceCrores: totalSold > 0 ? rupeesToCrores(totalSpentBigInt / BigInt(totalSold)) : 0,
    overallHighest: formatTopBuy(soldEntries[0] || null),
    byRole,
  };
}

function buildSquadStatePayload(room, viewerUserId) {
  const viewerParticipant = room.participants.find(
    (p) => p.userId === viewerUserId && isActiveSquadParticipant(p)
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
  let forfeitedTeams = 0;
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
    } else if (p.xiForfeited || !isActiveSquadParticipant(p)) {
      status = 'FORFEITED';
      forfeitedTeams += 1;
    } else {
      selectingTeams += 1;
    }

    // STRICT PRIVACY: only expose Playing XI once that franchise has finalized/locked!
    const visiblePlayingXi = status === 'LOCKED' ? serializeLockedPlayingXi(f.playingXi) : null;

    return {
      id: f.id,
      userId: p.userId,
      username: p.user.username,
      fullName: formatUserFullName(p.user, p.user.username),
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
      isForfeited: status === 'FORFEITED',
      status,
      playingXi: visiblePlayingXi,
    };
  });

  const viewerFranchiseObj = franchises.find((f) => f.isYou) || null;
  const viewerFranchiseRaw = viewerParticipant.franchise;
  const mySquad = viewerFranchiseRaw
    ? viewerFranchiseRaw.squadPlayers.map(serializeSquadEntry)
    : [];

  const noWinner =
    franchises.length > 0 && selectingTeams === 0 && lockedTeams === 0;

  return {
    serverNow: Date.now(),
    room: {
      id: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      hostUserId: room.hostUserId,
      hostUsername: room.host.username,
      isHost,
      aiEvaluationStarted: room.status === 'EVALUATING',
      xiDeadlineAt: room.xiDeadlineAt ? room.xiDeadlineAt.getTime() : null,
      cleanupAfter: room.cleanupAfter ? room.cleanupAfter.getTime() : null,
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
          isForfeited: viewerFranchiseObj.isForfeited,
          status: viewerFranchiseObj.status,
          canSelectXi:
            viewerFranchiseObj.hasMinimumPlayers &&
            !viewerFranchiseObj.isXiLocked &&
            !viewerFranchiseObj.isForfeited,
        }
      : null,
    myDraft: viewerParticipant.xiDraft || null,
    mySquad,
    myPlayingXi: viewerFranchiseObj?.playingXi || null,
    franchises,
    auctionInsights: buildAuctionInsights(room),
    evaluation: serializeAiEvaluation(room),
    stats: {
      totalTeams: franchises.length,
      lockedTeams,
      incompleteTeams,
      forfeitedTeams,
      selectingTeams,
      noWinner,
      noWinnerMessage: noWinner
        ? 'No Winner — No franchise reached 15 players.'
        : null,
      allTeamsFinalized:
        franchises.length > 0 && selectingTeams === 0,
      canBeginEvaluation:
        isHost &&
        room.status === 'COMPLETED' &&
        franchises.length > 0 &&
        selectingTeams === 0 &&
        lockedTeams >= 1,
    },
  };
}

/**
 * Enforces the 10-minute Playing XI selection deadline:
 * - If a team saved a complete valid draft -> auto-lock it!
 * - Otherwise -> mark participant xiForfeited = true so remaining teams can proceed!
 */
export async function enforcePlayingXiDeadlineTx(tx, room, now = new Date()) {
  if (!room || room.status !== 'COMPLETED') return false;

  // Backfill deadline for legacy completed rooms missing xiDeadlineAt.
  // Do NOT set cleanupAfter here — 30-minute cleanup starts only when all players exit or the room closes.
  if (!room.xiDeadlineAt) {
    const newDeadline = new Date(now.getTime() + PLAYING_XI_DEADLINE_MS);
    await tx.room.update({
      where: { id: room.id },
      data: { xiDeadlineAt: newDeadline },
    });
    room.xiDeadlineAt = newDeadline;
    return false;
  }

  if (now.getTime() < room.xiDeadlineAt.getTime()) return false;

  let changed = false;
  for (const participant of room.participants) {
    if (
      !participant.franchise ||
      participant.status === 'REMOVED' ||
      participant.status === 'LEFT' ||
      participant.leftPostAuctionAt ||
      participant.franchise.playingXi?.isLocked ||
      participant.xiForfeited ||
      participant.franchise.squadPlayers.length < MIN_PLAYING_XI_PLAYERS
    ) {
      continue;
    }

    const draft = participant.xiDraft;
    const squadById = new Map(participant.franchise.squadPlayers.map((sp) => [sp.id, sp]));
    const draftSlots = Array.isArray(draft?.slots) ? draft.slots.filter(Boolean) : [];
    const uniqueSlots = new Set(draftSlots);
    const capId = draft?.captainSquadPlayerId;
    const vcId = draft?.viceCaptainSquadPlayerId;
    const wkId = draft?.wicketkeeperSquadPlayerId;

    const validEntries =
      draftSlots.length === 11 &&
      uniqueSlots.size === 11 &&
      draftSlots.every((id) => squadById.has(id)) &&
      capId &&
      vcId &&
      wkId &&
      capId !== vcId &&
      uniqueSlots.has(capId) &&
      uniqueSlots.has(vcId) &&
      uniqueSlots.has(wkId)
        ? draftSlots.map((id) => squadById.get(id))
        : null;

    const wkEntry = validEntries ? squadById.get(wkId) : null;
    const isWkValid =
      wkEntry &&
      (wkEntry.player.primaryRole === 'WICKETKEEPER' ||
        wkEntry.player.secondaryRole === 'WICKETKEEPER');
    const osCount = validEntries
      ? validEntries.filter((sp) => !isIndianNationality(sp.player.nationality)).length
      : 99;

    if (validEntries && isWkValid && osCount <= MAX_XI_OVERSEAS) {
      const capEntry = squadById.get(capId);
      const vcEntry = squadById.get(vcId);
      await tx.playingXi.create({
        data: {
          roomId: room.id,
          franchiseId: participant.franchise.id,
          captainPlayerId: capEntry.playerId,
          viceCaptainPlayerId: vcEntry.playerId,
          wicketkeeperPlayerId: wkEntry.playerId,
          isLocked: true,
          slots: {
            create: validEntries.map((entry, idx) => ({
              slotNumber: idx + 1,
              squadPlayerId: entry.id,
              playerId: entry.playerId,
              isCaptain: entry.id === capEntry.id,
              isViceCaptain: entry.id === vcEntry.id,
              isWicketkeeper: entry.id === wkEntry.id,
            })),
          },
        },
      });
    } else {
      await tx.roomParticipant.update({
        where: { id: participant.id },
        data: { xiForfeited: true },
      });
      void incrementDailyMetrics({ xisForfeited: 1 });
    }
    changed = true;
  }

  return changed;
}

export async function savePlayingXiDraft(userId, rawIdentifier, draft) {
  return prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);

    const room = await findRoomForSquad(tx, roomRef.id);
    const participant = room.participants.find(
      (p) => p.userId === userId && isActiveSquadParticipant(p)
    );
    if (!participant || !participant.franchise) {
      throw new AppError(403, 'You do not have an active franchise in this room.', 'NOT_ROOM_MEMBER');
    }
    if (room.status !== 'COMPLETED') {
      throw new AppError(409, 'Draft can only be saved during Playing XI selection.', 'INVALID_ROOM_STATE');
    }

    const now = new Date();
    if (room.xiDeadlineAt && now.getTime() >= room.xiDeadlineAt.getTime()) {
      await enforcePlayingXiDeadlineTx(tx, room, now);
      return { saved: false, reason: 'DEADLINE_PASSED' };
    }
    if (participant.franchise.playingXi?.isLocked || participant.xiForfeited) {
      return { saved: false };
    }
    await tx.roomParticipant.update({
      where: { id: participant.id },
      data: { xiDraft: draft },
    });
    return { saved: true };
  });
}

export async function getSquadState(userId, rawIdentifier) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);
    const room = await findRoomForSquad(tx, roomRef.id);
    const viewerParticipant = room.participants.find(
      (p) => p.userId === userId && isActiveSquadParticipant(p)
    );
    if (!viewerParticipant) {
      throw new AppError(403, 'You are not a member of this room.', 'NOT_ROOM_MEMBER');
    }
    if (!POST_AUCTION_STATUSES.includes(room.status)) {
      throw new AppError(
        409,
        'Playing XI selection opens once the auction is completed.',
        'AUCTION_NOT_COMPLETED'
      );
    }
    const deadlineChanged = await enforcePlayingXiDeadlineTx(tx, room, new Date());
    const finalRoom = deadlineChanged ? await findRoomForSquad(tx, room.id) : room;
    return {
      roomId: finalRoom.id,
      roomCode: finalRoom.roomCode,
      deadlineChanged,
      state: buildSquadStatePayload(finalRoom, userId),
    };
  });

  if (outcome.deadlineChanged) {
    emitToRoom(outcome.roomId, 'squad:updated', {
      roomCode: outcome.roomCode,
      timestamp: Date.now(),
    });
  }
  return outcome.state;
}

export async function lockPlayingXi(userId, rawIdentifier, payload) {
  const outcome = await prisma.$transaction(async (tx) => {
    const roomRef = await findRoomForSquad(tx, rawIdentifier);
    await acquireSquadLock(tx, roomRef.id);

    const room = await findRoomForSquad(tx, roomRef.id);
    const participant = room.participants.find(
      (p) => p.userId === userId && isActiveSquadParticipant(p)
    );
    if (!participant || !participant.franchise) {
      throw new AppError(403, 'You do not have an active franchise in this room.', 'NOT_ROOM_MEMBER');
    }
    if (room.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'Playing XI can only be locked after the auction completes and before evaluation begins.',
        'INVALID_ROOM_STATE'
      );
    }

    const now = new Date();
    const deadlinePassed = Boolean(
      room.xiDeadlineAt && now.getTime() >= room.xiDeadlineAt.getTime()
    );
    if (deadlinePassed) {
      // Return instead of throwing inside $transaction so deadline enforcement commits!
      const deadlineChanged = await enforcePlayingXiDeadlineTx(tx, room, now);
      return { deadlinePassed: true, deadlineChanged, roomId: room.id, roomCode: room.roomCode };
    }
    if (participant.xiForfeited) {
      throw new AppError(
        409,
        'Your Playing XI deadline expired and your franchise was forfeited.',
        'XI_FORFEITED'
      );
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

    void incrementDailyMetrics({ xisLocked: 1 });
    const refreshed = await findRoomForSquad(tx, room.id);
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      xiId: xi.id,
      state: buildSquadStatePayload(refreshed, userId),
    };
  });

  if (outcome.deadlinePassed) {
    if (outcome.deadlineChanged) {
      emitToRoom(outcome.roomId, 'squad:updated', {
        roomCode: outcome.roomCode,
        timestamp: Date.now(),
      });
    }
    throw new AppError(
      409,
      'The 10-minute Playing XI selection deadline has passed.',
      'XI_DEADLINE_PASSED'
    );
  }

  emitToRoom(outcome.roomId, 'squad:updated', {
    roomCode: outcome.roomCode,
    timestamp: Date.now(),
  });
  return outcome.state;
}

export async function runAiEvaluationJob(roomId) {
  if (activeEvaluationRooms.has(roomId)) {
    return null;
  }
  activeEvaluationRooms.add(roomId);

  try {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: {
        aiEvaluation: true,
        participants: {
          orderBy: { joinOrder: 'asc' },
          include: {
            franchise: {
              include: {
                squadPlayers: { include: { player: true } },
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

    if (
      !room ||
      room.status !== 'EVALUATING' ||
      !room.aiEvaluation ||
      room.aiEvaluation.status === 'COMPLETED'
    ) {
      return null;
    }

    const { eligibleTeams, excludedTeams } = extractEvaluationInputs(room);
    const result =
      eligibleTeams.length === 1
        ? {
            provider: 'direct',
            model: 'single-qualified',
            rankings: buildDirectWinnerPayload(eligibleTeams[0]),
            errorMessage: null,
          }
        : await evaluateLockedTeams(eligibleTeams);
    const completedAt = new Date();

    const saved = await prisma.$transaction(async (tx) => {
      await acquireSquadLock(tx, room.id);
      const freshRoom = await tx.room.findUnique({
        where: { id: room.id },
        select: { id: true, roomCode: true, status: true, aiEvaluation: { select: { id: true, status: true } } },
      });
      if (
        !freshRoom ||
        freshRoom.status !== 'EVALUATING' ||
        !freshRoom.aiEvaluation ||
        freshRoom.aiEvaluation.status === 'COMPLETED'
      ) {
        return null;
      }

      await tx.aiEvaluation.update({
        where: { id: freshRoom.aiEvaluation.id },
        data: {
          status: 'COMPLETED',
          provider: result.provider,
          model: result.model,
          rankings: result.rankings,
          excludedTeams,
          errorMessage: result.errorMessage,
          completedAt,
        },
      });
      const providerField =
        result.provider === 'gemini'
          ? 'aiGeminiCount'
          : result.provider === 'groq'
            ? 'aiGroqCount'
            : 'aiFallbackCount';
      void incrementDailyMetrics({
        aiEvalCompleted: 1,
        [providerField]: 1,
      });
      return {
        roomId: freshRoom.id,
        roomCode: freshRoom.roomCode,
        provider: result.provider,
        model: result.model,
      };
    });

    if (saved) {
      if (saved.provider === 'fallback' && result.errorMessage) {
        console.warn(
          `[ai-eval] room #${saved.roomCode} fell back to ${saved.model}: ${result.errorMessage}`
        );
      } else {
        console.log(
          `[ai-eval] completed room #${saved.roomCode} via ${saved.provider} (${saved.model})`
        );
      }
      emitToRoom(saved.roomId, 'squad:evaluationCompleted', {
        roomCode: saved.roomCode,
        timestamp: Date.now(),
      });
    }
    return saved;
  } catch (err) {
    console.error(`[ai-eval] job failed for room ${roomId}:`, err.message);
    return null;
  } finally {
    activeEvaluationRooms.delete(roomId);
  }
}

export async function getAiEvaluation(userId, rawIdentifier) {
  const room = await findRoomForSquad(prisma, rawIdentifier);
  const viewerParticipant = room.participants.find(
    (p) => p.userId === userId && isActiveSquadParticipant(p)
  );
  if (!viewerParticipant) {
    throw new AppError(403, 'You are not a member of this room.', 'NOT_ROOM_MEMBER');
  }

  return {
    serverNow: Date.now(),
    room: {
      id: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      isHost: room.hostUserId === userId,
    },
    evaluation: serializeAiEvaluation(room),
  };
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
      let shouldTriggerJob = false;
      if (!room.aiEvaluation) {
        const { excludedTeams } = extractEvaluationInputs(room);
        await tx.aiEvaluation.create({
          data: {
            roomId: room.id,
            status: 'PENDING',
            excludedTeams,
            startedAt: new Date(),
          },
        });
        shouldTriggerJob = true;
      }
      const latest = shouldTriggerJob ? await findRoomForSquad(tx, room.id) : room;
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        shouldEmitStarted: shouldTriggerJob,
        shouldTriggerJob,
        state: buildSquadStatePayload(latest, hostUserId),
      };
    }

    if (room.status !== 'COMPLETED') {
      throw new AppError(
        409,
        'AI evaluation can only start after the auction completes.',
        'INVALID_ROOM_STATE'
      );
    }

    const now = new Date();
    const deadlineChanged = await enforcePlayingXiDeadlineTx(tx, room, now);
    const freshRoom = deadlineChanged ? await findRoomForSquad(tx, room.id) : room;
    const activeState = buildSquadStatePayload(freshRoom, hostUserId);
    if (activeState.stats.selectingTeams > 0) {
      throw new AppError(
        409,
        `Waiting for ${activeState.stats.selectingTeams} qualified team(s) to lock their Playing XI.`,
        'TEAMS_STILL_SELECTING'
      );
    }
    if (activeState.stats.lockedTeams === 0) {
      throw new AppError(
        409,
        'No Winner — No franchise reached 15 players.',
        'NO_QUALIFIED_TEAMS'
      );
    }

    const { eligibleTeams, excludedTeams } = extractEvaluationInputs(freshRoom);
    const isDirectWinner = eligibleTeams.length === 1;

    await tx.room.update({
      where: { id: room.id },
      data: { status: 'EVALUATING' },
    });

    await tx.aiEvaluation.upsert({
      where: { roomId: room.id },
      update: {},
      create: isDirectWinner
        ? {
            roomId: room.id,
            status: 'COMPLETED',
            provider: 'direct',
            model: 'single-qualified',
            rankings: buildDirectWinnerPayload(eligibleTeams[0]),
            excludedTeams,
            startedAt: now,
            completedAt: now,
          }
        : {
            roomId: room.id,
            status: 'PENDING',
            excludedTeams,
            startedAt: now,
          },
    });

    if (isDirectWinner) {
      void incrementDailyMetrics({ aiEvalCompleted: 1 });
    }
    const refreshed = await findRoomForSquad(tx, room.id);
    const evalStatus = refreshed.aiEvaluation?.status;
    return {
      roomId: room.id,
      roomCode: room.roomCode,
      shouldEmitStarted: evalStatus === 'PENDING',
      shouldEmitCompleted: evalStatus === 'COMPLETED',
      shouldTriggerJob: evalStatus === 'PENDING',
      state: buildSquadStatePayload(refreshed, hostUserId),
    };
  });

  if (outcome.shouldEmitStarted) {
    emitToRoom(outcome.roomId, 'squad:evaluationStarted', {
      roomCode: outcome.roomCode,
      timestamp: Date.now(),
    });
  }
  if (outcome.shouldEmitCompleted) {
    emitToRoom(outcome.roomId, 'squad:evaluationCompleted', {
      roomCode: outcome.roomCode,
      timestamp: Date.now(),
    });
  }
  if (outcome.shouldTriggerJob) {
    setImmediate(() => {
      runAiEvaluationJob(outcome.roomId).catch((err) => {
        console.error(`[ai-eval] background trigger failed for #${outcome.roomCode}:`, err.message);
      });
    });
  }
  return outcome.state;
}

/**
 * Post-auction exit to dashboard.
 * Keeps results alive for the 30-minute cleanup_after grace window (NO immediate delete on refresh!).
 * The periodic roomSweeper deletes the room cleanly after cleanupAfter passes.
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
          leftPostAuctionAt: participant.leftPostAuctionAt || new Date(),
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

    // Only start the 30-minute cleanup timer once ALL participants have left to Dashboard.
    let cleanupAfter = null;
    let newHost = null;
    if (remainingActive === 0) {
      cleanupAfter = new Date(Date.now() + ROOM_CLEANUP_GRACE_MS);
      await tx.room.update({
        where: { id: room.id },
        data: { cleanupAfter },
      });
    } else {
      const updateData = {};
      if (room.cleanupAfter) {
        updateData.cleanupAfter = null;
      }
      // Post-auction host leave: automatically transfer host to next active owner (ACTIVE preferred, lowest joinOrder).
      if (room.hostUserId === userId) {
        const candidates = await tx.roomParticipant.findMany({
          where: {
            roomId: room.id,
            status: { in: ACTIVE_PARTICIPANT_STATUSES },
            leftPostAuctionAt: null,
          },
          orderBy: { joinOrder: 'asc' },
          include: { user: { select: { id: true, username: true } } },
        });
        candidates.sort((a, b) => {
          const aConn = a.status === 'ACTIVE' ? 0 : 1;
          const bConn = b.status === 'ACTIVE' ? 0 : 1;
          if (aConn !== bConn) return aConn - bConn;
          return a.joinOrder - b.joinOrder;
        });
        if (candidates[0]) {
          updateData.hostUserId = candidates[0].userId;
          newHost = {
            userId: candidates[0].userId,
            username: candidates[0].user?.username || 'player',
          };
        }
      }
      if (Object.keys(updateData).length > 0) {
        await tx.room.update({
          where: { id: room.id },
          data: updateData,
        });
      }
    }

    return {
      roomId: room.id,
      roomCode: room.roomCode,
      deleted: false,
      newHost,
      scheduledCleanupAt: cleanupAfter ? cleanupAfter.getTime() : null,
      remainingActive,
    };
  });

  if (outcome.newHost) {
    emitToRoom(outcome.roomId, 'room:hostTransferred', {
      roomCode: outcome.roomCode,
      newHostUserId: outcome.newHost.userId,
      newHostUsername: outcome.newHost.username,
      reason: 'HOST_LEFT',
    });
  }
  emitToRoom(outcome.roomId, 'squad:updated', {
    roomCode: outcome.roomCode,
    timestamp: Date.now(),
  });

  return outcome;
}
