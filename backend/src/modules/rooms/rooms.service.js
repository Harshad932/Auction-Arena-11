import crypto from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { emitToRoom, emitToUser } from '../../sockets/index.js';
import { AppError } from '../../utils/AppError.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  ACTIVE_ROOM_STATUSES,
  COLOUR_META_BY_HEX,
  DASHBOARD_ACTIVE_ROOM_STATUSES,
  DEFAULT_MAX_PARTICIPANTS,
  DEFAULT_MIN_PARTICIPANTS,
  INITIAL_PURSE_RUPEES,
} from './rooms.constants.js';
import { isUuid, normalizeRoomIdentifier } from './rooms.validation.js';
import { clearAuctionTimer } from '../auction/auction.scheduler.js';
import {
  handleLiveParticipantRemovalTx,
  initializeAuctionSession,
  scheduleFromSession,
} from '../auction/auction.service.js';

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateCandidateRoomCode() {
  const first = CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
  const second = CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
  const num = crypto.randomInt(100, 1000);
  return `${first}${second}-${num}`;
}

async function generateUniqueRoomCode(tx) {
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const code = generateCandidateRoomCode();
    const existing = await tx.room.findUnique({
      where: { roomCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  throw new AppError(
    503,
    'Unable to generate a unique room code right now. Please try again.',
    'ROOM_CODE_GENERATION_FAILED'
  );
}

function serializeFranchise(franchise) {
  if (!franchise) return null;
  const colourMeta = COLOUR_META_BY_HEX.get(String(franchise.teamColour).toUpperCase()) || null;
  return {
    id: franchise.id,
    teamName: franchise.teamName,
    abbreviation: franchise.abbreviation,
    teamColour: franchise.teamColour,
    colourKey: colourMeta?.key || null,
    colourName: colourMeta?.name || franchise.teamColour,
    initialPurse: Number(franchise.initialPurse),
    remainingPurse: Number(franchise.remainingPurse),
    squadCount: franchise.squadCount,
    overseasCount: franchise.overseasCount,
  };
}

function serializeRoom(room, viewerUserId) {
  const isHost = room.hostUserId === viewerUserId;
  const activeParticipants = (room.participants || []).filter((p) =>
    ACTIVE_PARTICIPANT_STATUSES.includes(p.status)
  );

  const participants = activeParticipants
    .sort((a, b) => a.joinOrder - b.joinOrder)
    .map((participant) => ({
      id: participant.id,
      userId: participant.userId,
      username: participant.user?.username || 'player',
      fullName: participant.user?.fullName || participant.user?.username || 'Player',
      status: participant.status,
      joinOrder: participant.joinOrder,
      isHost: participant.userId === room.hostUserId,
      ready: participant.ready,
      admittedAt: participant.admittedAt,
      franchise: serializeFranchise(participant.franchise),
    }));

  const pendingJoinRequests = isHost
    ? (room.joinRequests || [])
        .filter((r) => r.status === 'PENDING')
        .sort((a, b) => new Date(a.requestedAt) - new Date(b.requestedAt))
        .map((req) => ({
          id: req.id,
          userId: req.userId,
          username: req.user?.username || 'player',
          fullName: req.user?.fullName || req.user?.username || 'Player',
          status: req.status,
          requestedAt: req.requestedAt,
        }))
    : [];

  return {
    id: room.id,
    roomCode: room.roomCode,
    roomName: room.roomName,
    hostUserId: room.hostUserId,
    hostUsername: room.host?.username || participants.find((p) => p.isHost)?.username || '',
    status: room.status,
    minParticipants: room.minParticipants,
    maxParticipants: room.maxParticipants,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    startedAt: room.startedAt,
    completedAt: room.completedAt,
    role: isHost ? 'HOST' : 'PARTICIPANT',
    participants,
    pendingJoinRequests,
  };
}

const ROOM_FULL_INCLUDE = {
  host: {
    select: {
      id: true,
      username: true,
      fullName: true,
    },
  },
  participants: {
    where: {
      status: { in: ACTIVE_PARTICIPANT_STATUSES },
    },
    orderBy: { joinOrder: 'asc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
      franchise: true,
    },
  },
  joinRequests: {
    where: {
      status: 'PENDING',
    },
    orderBy: { requestedAt: 'asc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          fullName: true,
        },
      },
    },
  },
};

async function findRoomByIdentifier(tx, rawIdentifier) {
  const normalized = normalizeRoomIdentifier(rawIdentifier);
  if (!normalized) {
    throw new AppError(404, 'Room not found.', 'ROOM_NOT_FOUND');
  }

  const where = isUuid(normalized)
    ? { id: normalized }
    : { roomCode: { equals: normalized.toUpperCase(), mode: 'insensitive' } };

  const room = await tx.room.findFirst({
    where,
    include: ROOM_FULL_INCLUDE,
  });

  if (!room) {
    throw new AppError(404, 'Room not found.', 'ROOM_NOT_FOUND');
  }

  return room;
}

async function ensureUserHasNoActiveRoom(tx, userId) {
  const activeMembership = await tx.roomParticipant.findFirst({
    where: {
      userId,
      status: { in: ACTIVE_PARTICIPANT_STATUSES },
      leftPostAuctionAt: null,
      room: {
        status: { in: DASHBOARD_ACTIVE_ROOM_STATUSES },
      },
    },
    include: {
      room: {
        select: {
          id: true,
          roomCode: true,
          roomName: true,
          status: true,
        },
      },
    },
  });

  if (activeMembership) {
    throw new AppError(
      409,
      `You are already in active room "${activeMembership.room.roomName}" (#${activeMembership.room.roomCode}). Close or leave it first.`,
      'ALREADY_IN_ACTIVE_ROOM',
      [
        {
          field: 'room',
          message: `Active room: #${activeMembership.room.roomCode}`,
          roomCode: activeMembership.room.roomCode,
        },
      ]
    );
  }
}

function ensureRoomHost(room, userId) {
  if (room.hostUserId !== userId) {
    throw new AppError(403, 'Only the room host can perform this action.', 'NOT_ROOM_HOST');
  }
}

function isActiveRoomUniqueViolation(err) {
  if (err?.code !== 'P2002') return false;
  const target = Array.isArray(err.meta?.target)
    ? err.meta.target.join(' ')
    : String(err.meta?.target || '');
  return (
    target.includes('room_participants_one_active_per_user_idx') ||
    target.includes('user_id') ||
    String(err.message || '').includes('room_participants_one_active_per_user_idx')
  );
}

async function acquireUserRoomLock(tx, userId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
}

export async function createRoom(userId, { roomName, franchiseName, abbreviation, teamColour }) {
  let room;
  try {
    room = await prisma.$transaction(async (tx) => {
      await acquireUserRoomLock(tx, userId);
      await ensureUserHasNoActiveRoom(tx, userId);

      const roomCode = await generateUniqueRoomCode(tx);

      const createdRoom = await tx.room.create({
        data: {
          roomCode,
          roomName,
          hostUserId: userId,
          status: 'WAITING',
          minParticipants: DEFAULT_MIN_PARTICIPANTS,
          maxParticipants: DEFAULT_MAX_PARTICIPANTS,
        },
      });

      const hostParticipant = await tx.roomParticipant.create({
        data: {
          roomId: createdRoom.id,
          userId,
          status: 'ACTIVE',
          joinOrder: 1,
          ready: true,
        },
      });

      await tx.franchise.create({
        data: {
          roomId: createdRoom.id,
          participantId: hostParticipant.id,
          teamName: franchiseName,
          abbreviation,
          teamColour,
          initialPurse: INITIAL_PURSE_RUPEES,
          remainingPurse: INITIAL_PURSE_RUPEES,
        },
      });

      return tx.room.findUnique({
        where: { id: createdRoom.id },
        include: ROOM_FULL_INCLUDE,
      });
    });
  } catch (err) {
    if (isActiveRoomUniqueViolation(err)) {
      throw new AppError(
        409,
        'You are already in an active room. Close or leave it before creating a new one.',
        'ALREADY_IN_ACTIVE_ROOM'
      );
    }
    throw err;
  }

  return serializeRoom(room, userId);
}

export async function getCurrentActiveRoom(userId) {
  const membership = await prisma.roomParticipant.findFirst({
    where: {
      userId,
      status: { in: ACTIVE_PARTICIPANT_STATUSES },
      leftPostAuctionAt: null,
      room: {
        status: { in: DASHBOARD_ACTIVE_ROOM_STATUSES },
      },
    },
    orderBy: { admittedAt: 'desc' },
    select: {
      roomId: true,
    },
  });

  if (!membership) {
    return null;
  }

  const room = await prisma.room.findUnique({
    where: { id: membership.roomId },
    include: ROOM_FULL_INCLUDE,
  });

  return room ? serializeRoom(room, userId) : null;
}

export async function getRoomByIdentifier(userId, rawIdentifier) {
  const room = await findRoomByIdentifier(prisma, rawIdentifier);

  const isMember = room.participants.some(
    (p) => p.userId === userId && ACTIVE_PARTICIPANT_STATUSES.includes(p.status)
  );
  const isHost = room.hostUserId === userId;

  if (!isMember && !isHost) {
    throw new AppError(403, 'You are not a member of this room.', 'NOT_ROOM_MEMBER');
  }

  return serializeRoom(room, userId);
}

export async function acceptJoinRequest(hostUserId, rawIdentifier, requestId) {
  const updatedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    if (room.status !== 'WAITING' && room.status !== 'READY') {
      throw new AppError(
        409,
        'Cannot accept join requests after the auction has started or closed.',
        'ROOM_NOT_ACCEPTING_REQUESTS'
      );
    }

    const request = await tx.roomJoinRequest.findFirst({
      where: {
        id: requestId,
        roomId: room.id,
      },
    });

    if (!request) {
      throw new AppError(404, 'Join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    if (request.status !== 'PENDING') {
      throw new AppError(409, 'This join request has already been handled.', 'JOIN_REQUEST_RESOLVED');
    }

    const activeCount = room.participants.length;
    if (activeCount >= room.maxParticipants) {
      throw new AppError(409, 'Room capacity reached (10 franchises maximum).', 'ROOM_FULL');
    }

    await acquireUserRoomLock(tx, request.userId);
    await ensureUserHasNoActiveRoom(tx, request.userId);

    const lastParticipant = await tx.roomParticipant.findFirst({
      where: { roomId: room.id },
      orderBy: { joinOrder: 'desc' },
      select: { joinOrder: true },
    });
    const nextJoinOrder = (lastParticipant?.joinOrder || 0) + 1;

    const existingMembership = await tx.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: request.userId,
        },
      },
      include: { franchise: true },
    });

    const now = new Date();
    if (existingMembership) {
      await tx.roomParticipant.update({
        where: { id: existingMembership.id },
        data: {
          status: 'ACTIVE',
          joinOrder: nextJoinOrder,
          admittedAt: now,
          ready: false,
          disconnectedAt: null,
          removedAt: null,
        },
      });
    } else {
      await tx.roomParticipant.create({
        data: {
          roomId: room.id,
          userId: request.userId,
          status: 'ACTIVE',
          joinOrder: nextJoinOrder,
          admittedAt: now,
          ready: false,
        },
      });
    }

    await tx.roomJoinRequest.update({
      where: { id: request.id },
      data: {
        status: 'ACCEPTED',
        respondedAt: now,
        respondedBy: hostUserId,
      },
    });

    return tx.room.findUnique({
      where: { id: room.id },
      include: ROOM_FULL_INCLUDE,
    });
  });

  const serialized = serializeRoom(updatedRoom, hostUserId);
  const acceptedRequest = await prisma.roomJoinRequest.findUnique({
    where: { id: requestId },
    select: { userId: true },
  });
  if (acceptedRequest?.userId) {
    emitToUser(acceptedRequest.userId, 'room:requestAccepted', {
      roomCode: serialized.roomCode,
      roomName: serialized.roomName,
      roomId: serialized.id,
    });
  }
  emitToRoom(serialized.id, 'room:updated', { roomCode: serialized.roomCode });
  return serialized;
}

export async function rejectJoinRequest(hostUserId, rawIdentifier, requestId) {
  const updatedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    const request = await tx.roomJoinRequest.findFirst({
      where: {
        id: requestId,
        roomId: room.id,
      },
    });

    if (!request) {
      throw new AppError(404, 'Join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    if (request.status !== 'PENDING') {
      throw new AppError(409, 'This join request has already been handled.', 'JOIN_REQUEST_RESOLVED');
    }

    await tx.roomJoinRequest.update({
      where: { id: request.id },
      data: {
        status: 'REJECTED',
        respondedAt: new Date(),
        respondedBy: hostUserId,
      },
    });

    return tx.room.findUnique({
      where: { id: room.id },
      include: ROOM_FULL_INCLUDE,
    });
  });

  const serialized = serializeRoom(updatedRoom, hostUserId);
  const rejectedRequest = await prisma.roomJoinRequest.findUnique({
    where: { id: requestId },
    select: { userId: true },
  });
  if (rejectedRequest?.userId) {
    emitToUser(rejectedRequest.userId, 'room:requestRejected', {
      roomCode: serialized.roomCode,
      roomName: serialized.roomName,
    });
  }
  emitToRoom(serialized.id, 'room:updated', { roomCode: serialized.roomCode });
  return serialized;
}

export async function removeParticipant(hostUserId, rawIdentifier, participantUserId) {
  const updatedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    if (room.status === 'CLOSED' || room.status === 'COMPLETED' || room.status === 'CLEANUP') {
      throw new AppError(409, 'This room is already closed.', 'ROOM_CLOSED');
    }

    if (participantUserId === hostUserId) {
      throw new AppError(400, 'Host cannot remove themselves. Use Close Room instead.', 'CANNOT_REMOVE_HOST');
    }

    const participant = await tx.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId: participantUserId,
        },
      },
      include: { franchise: true },
    });

    if (!participant || !ACTIVE_PARTICIPANT_STATUSES.includes(participant.status)) {
      throw new AppError(404, 'Active participant not found in this room.', 'PARTICIPANT_NOT_FOUND');
    }

    let auctionTimerUpdate = null;
    // While waiting in the lobby, release their franchise so their colour & abbreviation become available again.
    if (participant.franchise && (room.status === 'WAITING' || room.status === 'READY')) {
      await tx.franchise.delete({
        where: { id: participant.franchise.id },
      });
    } else if (room.status === 'LIVE' || room.status === 'PAUSED') {
      auctionTimerUpdate = await handleLiveParticipantRemovalTx(tx, room, participantUserId, hostUserId);
    }

    await tx.roomParticipant.update({
      where: { id: participant.id },
      data: {
        status: 'REMOVED',
        ready: false,
        removedAt: new Date(),
      },
    });

    const refreshed = await tx.room.findUnique({
      where: { id: room.id },
      include: ROOM_FULL_INCLUDE,
    });
    return { room: refreshed, auctionTimerUpdate };
  });

  const serialized = serializeRoom(updatedRoom.room, hostUserId);
  if (updatedRoom.auctionTimerUpdate) {
    scheduleFromSession(
      serialized.id,
      updatedRoom.auctionTimerUpdate.phaseEndsAt,
      updatedRoom.auctionTimerUpdate.isPaused,
      updatedRoom.auctionTimerUpdate.phase
    );
  }
  emitToUser(participantUserId, 'room:participantRemoved', {
    roomCode: serialized.roomCode,
    roomName: serialized.roomName,
  });
  emitToRoom(serialized.id, 'room:updated', { roomCode: serialized.roomCode });
  if (updatedRoom.room.status === 'LIVE' || updatedRoom.room.status === 'PAUSED') {
    emitToRoom(serialized.id, 'auction:updated', { roomCode: serialized.roomCode, timestamp: Date.now() });
  } else if (updatedRoom.room.status === 'COMPLETED' || updatedRoom.room.status === 'EVALUATING') {
    emitToRoom(serialized.id, 'squad:updated', { roomCode: serialized.roomCode, timestamp: Date.now() });
  }
  return serialized;
}

export async function closeRoom(hostUserId, rawIdentifier) {
  const closedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    if (room.status === 'CLOSED' || room.status === 'COMPLETED' || room.status === 'CLEANUP') {
      return room;
    }

    const now = new Date();

    await tx.roomJoinRequest.updateMany({
      where: {
        roomId: room.id,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
        respondedAt: now,
        respondedBy: hostUserId,
      },
    });

    await tx.roomParticipant.updateMany({
      where: {
        roomId: room.id,
        status: { in: ACTIVE_PARTICIPANT_STATUSES },
      },
      data: {
        status: 'LEFT',
        ready: false,
      },
    });

    return tx.room.update({
      where: { id: room.id },
      data: {
        status: 'CLOSED',
        completedAt: now,
      },
      include: ROOM_FULL_INCLUDE,
    });
  });

  clearAuctionTimer(closedRoom.id);
  emitToRoom(closedRoom.id, 'room:closed', {
    roomCode: closedRoom.roomCode,
    roomName: closedRoom.roomName,
  });

  return {
    id: closedRoom.id,
    roomCode: closedRoom.roomCode,
    roomName: closedRoom.roomName,
    status: closedRoom.status,
    completedAt: closedRoom.completedAt,
  };
}

export async function startAuction(hostUserId, rawIdentifier) {
  const startsAt = Date.now() + 3000;
  const startedResult = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    if (room.status === 'LIVE') {
      const existingSession = await tx.auctionSession.findUnique({ where: { roomId: room.id } });
      return { room, session: existingSession, alreadyLive: true };
    }

    if (room.status !== 'WAITING' && room.status !== 'READY') {
      throw new AppError(409, 'This room cannot be started in its current state.', 'INVALID_ROOM_STATE');
    }

    const activeParticipants = room.participants.filter((p) =>
      ACTIVE_PARTICIPANT_STATUSES.includes(p.status)
    );

    if (activeParticipants.length < room.minParticipants) {
      throw new AppError(
        409,
        `At least ${room.minParticipants} active participants are required to start the auction.`,
        'NOT_ENOUGH_PARTICIPANTS'
      );
    }

    const unready = activeParticipants.filter((p) => !p.franchise || !p.ready);
    if (unready.length > 0) {
      const names = unready.map((p) => `@${p.user?.username || 'player'}`).join(', ');
      throw new AppError(
        409,
        `All participants must complete franchise setup and be ready before starting. Waiting for: ${names}.`,
        'PARTICIPANTS_NOT_READY'
      );
    }

    const session = await initializeAuctionSession(tx, room.id, startsAt);

    const updatedRoom = await tx.room.update({
      where: { id: room.id },
      data: {
        status: 'LIVE',
        startedAt: new Date(),
      },
      include: ROOM_FULL_INCLUDE,
    });

    return { room: updatedRoom, session, alreadyLive: false };
  });

  const serialized = serializeRoom(startedResult.room, hostUserId);
  if (startedResult.session && !startedResult.alreadyLive) {
    scheduleFromSession(
      serialized.id,
      startedResult.session.phaseEndsAt,
      startedResult.session.isPaused,
      startedResult.session.phase
    );
  }
  emitToRoom(serialized.id, 'room:auctionStarting', {
    roomCode: serialized.roomCode,
    roomName: serialized.roomName,
    countdownSeconds: 3,
    startsAt,
  });
  return { ...serialized, countdownSeconds: 3, startsAt };
}

export async function createJoinRequest(userId, { roomCode }) {
  const result = await prisma.$transaction(async (tx) => {
    await acquireUserRoomLock(tx, userId);
    await ensureUserHasNoActiveRoom(tx, userId);

    const room = await tx.room.findFirst({
      where: {
        roomCode: { equals: roomCode.toUpperCase(), mode: 'insensitive' },
      },
      include: {
        participants: {
          where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
          select: { id: true, userId: true },
        },
      },
    });

    if (!room) {
      throw new AppError(404, `No room found with code #${roomCode.toUpperCase()}.`, 'ROOM_NOT_FOUND');
    }

    if (room.status !== 'WAITING' && room.status !== 'READY') {
      throw new AppError(
        409,
        'This room is no longer accepting join requests.',
        'ROOM_NOT_ACCEPTING_REQUESTS'
      );
    }

    if (room.participants.some((p) => p.userId === userId)) {
      throw new AppError(409, 'You are already a member of this room.', 'ALREADY_IN_ROOM');
    }

    if (room.participants.length >= room.maxParticipants) {
      throw new AppError(409, 'This room is full (10/10 franchises).', 'ROOM_FULL');
    }

    const existingPending = await tx.roomJoinRequest.findFirst({
      where: {
        roomId: room.id,
        userId,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      throw new AppError(
        409,
        `You already have a pending join request for #${room.roomCode}.`,
        'JOIN_REQUEST_PENDING'
      );
    }

    // Cancel any older pending request this user had for a different room.
    await tx.roomJoinRequest.updateMany({
      where: {
        userId,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
        respondedAt: new Date(),
      },
    });

    const createdRequest = await tx.roomJoinRequest.create({
      data: {
        roomId: room.id,
        userId,
        status: 'PENDING',
      },
      include: {
        user: {
          select: { id: true, username: true, fullName: true },
        },
        room: {
          select: { id: true, roomCode: true, roomName: true, hostUserId: true },
        },
      },
    });

    return createdRequest;
  });

  emitToUser(result.room.hostUserId, 'room:joinRequest', {
    roomCode: result.room.roomCode,
    roomId: result.room.id,
    request: {
      id: result.id,
      userId: result.userId,
      username: result.user?.username || 'player',
      fullName: result.user?.fullName || result.user?.username || 'Player',
      requestedAt: result.requestedAt,
    },
  });
  emitToRoom(result.room.id, 'room:updated', { roomCode: result.room.roomCode });

  return {
    id: result.id,
    roomId: result.room.id,
    roomCode: result.room.roomCode,
    roomName: result.room.roomName,
    status: result.status,
    requestedAt: result.requestedAt,
  };
}

export async function getMyPendingJoinRequest(userId) {
  const request = await prisma.roomJoinRequest.findFirst({
    where: {
      userId,
      status: 'PENDING',
      room: {
        status: { in: ['WAITING', 'READY'] },
      },
    },
    orderBy: { requestedAt: 'desc' },
    include: {
      room: {
        select: { id: true, roomCode: true, roomName: true, status: true },
      },
    },
  });

  if (!request) return null;

  return {
    id: request.id,
    roomId: request.room.id,
    roomCode: request.room.roomCode,
    roomName: request.room.roomName,
    status: request.status,
    requestedAt: request.requestedAt,
  };
}

export async function cancelJoinRequest(userId, requestId) {
  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.roomJoinRequest.findFirst({
      where: {
        id: requestId,
        userId,
      },
      include: {
        room: { select: { id: true, roomCode: true } },
      },
    });

    if (!request) {
      throw new AppError(404, 'Pending join request not found.', 'JOIN_REQUEST_NOT_FOUND');
    }

    const updated = await tx.roomJoinRequest.updateMany({
      where: {
        id: requestId,
        userId,
        status: 'PENDING',
      },
      data: {
        status: 'CANCELLED',
        respondedAt: new Date(),
        respondedBy: userId,
      },
    });

    if (updated.count === 0) {
      const latest = await tx.roomJoinRequest.findUnique({
        where: { id: requestId },
        select: { status: true },
      });
      throw new AppError(
        409,
        `This join request was already ${String(latest?.status || 'resolved').toLowerCase()}.`,
        'JOIN_REQUEST_RESOLVED'
      );
    }

    return request.room;
  });

  emitToRoom(result.id, 'room:updated', { roomCode: result.roomCode });
  return { id: requestId, roomCode: result.roomCode, status: 'CANCELLED' };
}

export async function deleteAuctionRoom(hostUserId, rawIdentifier) {
  const deletedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);
    ensureRoomHost(room, hostUserId);

    // Cascade deletes participants, join requests, and franchises so everyone is removed cleanly.
    await tx.room.delete({
      where: { id: room.id },
    });

    return {
      id: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
    };
  });

  clearAuctionTimer(deletedRoom.id);
  emitToRoom(deletedRoom.id, 'room:closed', {
    roomCode: deletedRoom.roomCode,
    roomName: deletedRoom.roomName,
    deleted: true,
  });

  return deletedRoom;
}

export async function leaveRoom(userId, rawIdentifier) {
  const result = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);

    if (room.hostUserId === userId) {
      throw new AppError(
        400,
        'The host cannot leave using Leave Room. Use Close Room instead.',
        'HOST_CANNOT_LEAVE'
      );
    }

    const participant = await tx.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId,
        },
      },
      include: { franchise: true },
    });

    if (!participant || !ACTIVE_PARTICIPANT_STATUSES.includes(participant.status)) {
      throw new AppError(404, 'You are not an active participant in this room.', 'NOT_ROOM_MEMBER');
    }

    if (participant.franchise && (room.status === 'WAITING' || room.status === 'READY')) {
      await tx.franchise.delete({
        where: { id: participant.franchise.id },
      });
    }

    await tx.roomParticipant.update({
      where: { id: participant.id },
      data: {
        status: 'LEFT',
        ready: false,
      },
    });

    return { id: room.id, roomCode: room.roomCode, roomName: room.roomName };
  });

  emitToRoom(result.id, 'room:updated', { roomCode: result.roomCode });
  return result;
}

export async function saveParticipantFranchise(
  userId,
  rawIdentifier,
  { teamName, abbreviation, teamColour, ready = true }
) {
  let updatedRoom;
  try {
    updatedRoom = await prisma.$transaction(async (tx) => {
      const room = await findRoomByIdentifier(tx, rawIdentifier);

      if (room.status !== 'WAITING' && room.status !== 'READY') {
        throw new AppError(
          409,
          'Franchise cannot be modified after the auction has started.',
          'AUCTION_ALREADY_STARTED'
        );
      }

      const participant = await tx.roomParticipant.findUnique({
        where: {
          roomId_userId: {
            roomId: room.id,
            userId,
          },
        },
        include: { franchise: true },
      });

      if (!participant || !ACTIVE_PARTICIPANT_STATUSES.includes(participant.status)) {
        throw new AppError(403, 'You are not an active member of this room.', 'NOT_ROOM_MEMBER');
      }

      // First-come, first-served uniqueness check (excluding this participant's own franchise).
      const conflictingColour = await tx.franchise.findFirst({
        where: {
          roomId: room.id,
          teamColour: { equals: teamColour, mode: 'insensitive' },
          participantId: { not: participant.id },
        },
      });
      if (conflictingColour) {
        throw new AppError(
          409,
          'That team colour has already been claimed by another player.',
          'TEAM_COLOUR_UNAVAILABLE',
          [{ field: 'teamColour', message: 'That team colour is already taken.' }]
        );
      }

      const conflictingAbbr = await tx.franchise.findFirst({
        where: {
          roomId: room.id,
          abbreviation: { equals: abbreviation, mode: 'insensitive' },
          participantId: { not: participant.id },
        },
      });
      if (conflictingAbbr) {
        throw new AppError(
          409,
          `The abbreviation "${abbreviation}" is already taken in this room.`,
          'ABBREVIATION_UNAVAILABLE',
          [{ field: 'abbreviation', message: 'That abbreviation is already taken.' }]
        );
      }

      if (participant.franchise) {
        await tx.franchise.update({
          where: { id: participant.franchise.id },
          data: {
            teamName,
            abbreviation,
            teamColour,
          },
        });
      } else {
        await tx.franchise.create({
          data: {
            roomId: room.id,
            participantId: participant.id,
            teamName,
            abbreviation,
            teamColour,
            initialPurse: INITIAL_PURSE_RUPEES,
            remainingPurse: INITIAL_PURSE_RUPEES,
          },
        });
      }

      await tx.roomParticipant.update({
        where: { id: participant.id },
        data: { ready },
      });

      return tx.room.findUnique({
        where: { id: room.id },
        include: ROOM_FULL_INCLUDE,
      });
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      const targetText = Array.isArray(err.meta?.target)
        ? err.meta.target.join(' ').toLowerCase()
        : String(err.meta?.target || '').toLowerCase();
      if (targetText.includes('colour') || targetText.includes('color')) {
        throw new AppError(
          409,
          'That team colour has already been claimed by another player.',
          'TEAM_COLOUR_UNAVAILABLE'
        );
      }
      if (targetText.includes('abbreviation')) {
        throw new AppError(
          409,
          'That abbreviation is already taken in this room.',
          'ABBREVIATION_UNAVAILABLE'
        );
      }
    }
    throw err;
  }

  const serialized = serializeRoom(updatedRoom, userId);
  emitToRoom(serialized.id, 'room:updated', { roomCode: serialized.roomCode });
  return serialized;
}

export async function setParticipantReady(userId, rawIdentifier, { ready }) {
  const updatedRoom = await prisma.$transaction(async (tx) => {
    const room = await findRoomByIdentifier(tx, rawIdentifier);

    if (room.status !== 'WAITING' && room.status !== 'READY') {
      throw new AppError(
        409,
        'Ready status cannot be changed after the auction has started.',
        'AUCTION_ALREADY_STARTED'
      );
    }

    const participant = await tx.roomParticipant.findUnique({
      where: {
        roomId_userId: {
          roomId: room.id,
          userId,
        },
      },
      include: { franchise: true },
    });

    if (!participant || !ACTIVE_PARTICIPANT_STATUSES.includes(participant.status)) {
      throw new AppError(403, 'You are not an active member of this room.', 'NOT_ROOM_MEMBER');
    }

    if (ready && !participant.franchise) {
      throw new AppError(
        400,
        'Please lock your franchise name, abbreviation, and team colour before marking Ready.',
        'FRANCHISE_REQUIRED'
      );
    }

    await tx.roomParticipant.update({
      where: { id: participant.id },
      data: { ready },
    });

    return tx.room.findUnique({
      where: { id: room.id },
      include: ROOM_FULL_INCLUDE,
    });
  });

  const serialized = serializeRoom(updatedRoom, userId);
  emitToRoom(serialized.id, 'room:updated', { roomCode: serialized.roomCode });
  return serialized;
}
