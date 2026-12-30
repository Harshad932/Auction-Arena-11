import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env, isAllowedOrigin } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  ACTIVE_ROOM_STATUSES,
  HOST_DISCONNECT_GRACE_MS,
} from '../modules/rooms/rooms.constants.js';
import { isUuid, normalizeRoomIdentifier } from '../modules/rooms/rooms.validation.js';
import { autoTransferDisconnectedHost } from '../modules/rooms/rooms.service.js';

let ioInstance = null;
const hostDisconnectTimers = new Map(); // key: `${roomId}:${userId}`

function clearHostDisconnectTimer(roomId, userId) {
  const key = `${roomId}:${userId}`;
  const existing = hostDisconnectTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    hostDisconnectTimers.delete(key);
  }
}

export function scheduleHostDisconnectTimer(roomId, userId) {
  clearHostDisconnectTimer(roomId, userId);
  const key = `${roomId}:${userId}`;
  const timer = setTimeout(async () => {
    hostDisconnectTimers.delete(key);
    try {
      await autoTransferDisconnectedHost(roomId, userId);
    } catch (err) {
      console.error(`[socket] host disconnect auto-transfer failed for room ${roomId}:`, err.message);
    }
  }, HOST_DISCONNECT_GRACE_MS);
  timer.unref?.();
  hostDisconnectTimers.set(key, timer);
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function emitToRoom(roomId, event, payload) {
  if (!ioInstance || !roomId) return;
  ioInstance.to(`room:${roomId}`).emit(event, payload);
}

export function disconnectUserSockets(userId, options = {}) {
  if (!ioInstance || !userId) return;
  try {
    const target = ioInstance.in(`user:${userId}`);
    if (options?.reason === 'LOGGED_IN_ELSEWHERE') {
      target.emit('auth:loggedOutElsewhere', {
        message: 'You were signed out because your account logged in on another device.',
      });
      const timer = setTimeout(() => {
        try {
          ioInstance?.in(`user:${userId}`).disconnectSockets(true);
        } catch (err) {
          console.error(`[socket] failed disconnecting sockets for user ${userId}:`, err.message);
        }
      }, 60);
      timer.unref?.();
      return;
    }
    target.disconnectSockets(true);
  } catch (err) {
    console.error(`[socket] failed disconnecting sockets for user ${userId}:`, err.message);
  }
}

async function resolveLeaveRoomId(rawIdentifier) {
  const normalized = normalizeRoomIdentifier(rawIdentifier);
  if (!normalized) return null;
  if (isUuid(normalized)) return normalized;
  const room = await prisma.room.findFirst({
    where: { roomCode: { equals: normalized.toUpperCase(), mode: 'insensitive' } },
    select: { id: true },
  });
  return room?.id || null;
}

export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const rawToken = socket.handshake.auth?.token;
      if (!rawToken || typeof rawToken !== 'string') {
        return next(new Error('UNAUTHORIZED'));
      }
      const payload = jwt.verify(rawToken, env.jwtAccessSecret, { algorithms: ['HS256'] });
      if (!payload || payload.type !== 'access' || !payload.sub || !isUuid(payload.sub)) {
        return next(new Error('UNAUTHORIZED'));
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, accountStatus: true, tokenVersion: true },
      });
      if (!user || user.accountStatus !== 'ACTIVE') {
        return next(new Error('UNAUTHORIZED'));
      }
      if (typeof payload.tv === 'number' && payload.tv !== user.tokenVersion) {
        return next(new Error('UNAUTHORIZED'));
      }
      socket.data.userId = user.id;
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    socket.join(`user:${userId}`);
    const joinAttempts = [];

    socket.on('room:join', async (rawIdentifier, ack) => {
      try {
        const nowMs = Date.now();
        while (joinAttempts.length > 0 && nowMs - joinAttempts[0] > 10_000) {
          joinAttempts.shift();
        }
        if (joinAttempts.length >= 10) {
          ack?.({ ok: false, error: 'Too many room join attempts. Please slow down.' });
          return;
        }
        joinAttempts.push(nowMs);

        const normalized = normalizeRoomIdentifier(rawIdentifier);
        if (!normalized) {
          ack?.({ ok: false, error: 'Invalid room identifier.' });
          return;
        }
        const where = isUuid(normalized)
          ? { id: normalized }
          : { roomCode: { equals: normalized.toUpperCase(), mode: 'insensitive' } };

        const room = await prisma.room.findFirst({
          where: {
            ...where,
            status: { in: [...ACTIVE_ROOM_STATUSES, 'COMPLETED', 'EVALUATING'] },
          },
          select: {
            id: true,
            hostUserId: true,
            participants: {
              where: {
                userId,
                status: { in: ACTIVE_PARTICIPANT_STATUSES },
              },
              select: { id: true },
            },
          },
        });

        if (!room || room.participants.length === 0) {
          ack?.({ ok: false, error: 'Not authorized for this room.' });
          return;
        }

        // Leave previous room channel first so switching rooms doesn't leave stale memberships.
        const previousRoomChannel = socket.data.activeRoomChannel;
        const roomChannel = `room:${room.id}`;
        if (previousRoomChannel && previousRoomChannel !== roomChannel) {
          await socket.leave(previousRoomChannel);
        }

        await socket.join(roomChannel);
        // If socket disconnected while awaiting DB lookups, undo join and skip flipping ACTIVE.
        if (!socket.connected) {
          await socket.leave(roomChannel);
          return;
        }

        socket.data.activeRoomChannel = roomChannel;
        socket.data.activeRoomId = room.id;

        // Clear any pending disconnect grace timer & mark DISCONNECTED participant back to ACTIVE
        // (never revives LEFT/REMOVED and never yanks host away if already transferred!).
        clearHostDisconnectTimer(room.id, userId);
        await prisma.roomParticipant.updateMany({
          where: {
            roomId: room.id,
            userId,
            status: 'DISCONNECTED',
            leftPostAuctionAt: null,
          },
          data: {
            status: 'ACTIVE',
            disconnectedAt: null,
          },
        });

        // Re-check socket connection right after the DB update so a fast disconnect
        // during room:join doesn't strand an offline host as ACTIVE forever.
        if (!socket.connected) {
          const socketsInRoom = await io.in(roomChannel).fetchSockets();
          const stillConnected = socketsInRoom.some((s) => s.data.userId === userId);
          if (!stillConnected) {
            await prisma.roomParticipant.updateMany({
              where: { roomId: room.id, userId, status: 'ACTIVE', leftPostAuctionAt: null },
              data: { status: 'DISCONNECTED', disconnectedAt: new Date() },
            });
            if (room.hostUserId === userId) {
              scheduleHostDisconnectTimer(room.id, userId);
            }
          }
          return;
        }

        ack?.({ ok: true, roomId: room.id });
      } catch {
        ack?.({ ok: false, error: 'Unable to join room channel.' });
      }
    });

    socket.on('room:leave', async (rawIdentifier) => {
      try {
        if (typeof rawIdentifier === 'string' && rawIdentifier.trim()) {
          const resolvedId = await resolveLeaveRoomId(rawIdentifier);
          const channel = resolvedId ? `room:${resolvedId}` : null;
          if (channel) {
            await socket.leave(channel);
          }
          if (!channel || socket.data.activeRoomId === resolvedId) {
            socket.data.activeRoomChannel = null;
            socket.data.activeRoomId = null;
          }
        } else if (socket.data.activeRoomChannel) {
          await socket.leave(socket.data.activeRoomChannel);
          socket.data.activeRoomChannel = null;
          socket.data.activeRoomId = null;
        }
      } catch (err) {
        console.error('[socket] room:leave failed:', err.message);
      }
    });

    socket.on('disconnect', async () => {
      const roomId = socket.data.activeRoomId;
      socket.data.activeRoomChannel = null;
      socket.data.activeRoomId = null;
      if (!roomId) return;
      try {
        const socketsInRoom = await io.in(`room:${roomId}`).fetchSockets();
        const stillConnected = socketsInRoom.some((s) => s.data.userId === userId);
        if (stillConnected) return;

        const now = new Date();
        const updated = await prisma.roomParticipant.updateMany({
          where: {
            roomId,
            userId,
            status: 'ACTIVE',
            leftPostAuctionAt: null,
          },
          data: {
            status: 'DISCONNECTED',
            disconnectedAt: now,
          },
        });

        if (updated.count === 0) return;

        // Re-check if the user reconnected in another socket during the DB write.
        const postCheckSockets = await io.in(`room:${roomId}`).fetchSockets();
        if (postCheckSockets.some((s) => s.data.userId === userId)) {
          await prisma.roomParticipant.updateMany({
            where: { roomId, userId, status: 'DISCONNECTED', leftPostAuctionAt: null },
            data: { status: 'ACTIVE', disconnectedAt: null },
          });
          return;
        }

        const room = await prisma.room.findUnique({
          where: { id: roomId },
          select: { hostUserId: true, status: true },
        });
        if (
          room &&
          room.hostUserId === userId &&
          room.status !== 'CLOSED' &&
          room.status !== 'CLEANUP'
        ) {
          scheduleHostDisconnectTimer(roomId, userId);
        }
      } catch (err) {
        console.error(`[socket] disconnect tracking failed for room ${roomId}:`, err.message);
      }
    });
  });

  ioInstance = io;
  return io;
}
