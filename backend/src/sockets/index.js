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

function scheduleHostDisconnectTimer(roomId, userId) {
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
      const payload = jwt.verify(rawToken, env.jwtAccessSecret);
      if (!payload || payload.type !== 'access' || !payload.sub) {
        return next(new Error('UNAUTHORIZED'));
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, accountStatus: true },
      });
      if (!user || user.accountStatus !== 'ACTIVE') {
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

    socket.on('room:join', async (rawIdentifier, ack) => {
      try {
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

        if (!room || (room.hostUserId !== userId && room.participants.length === 0)) {
          ack?.({ ok: false, error: 'Not authorized for this room.' });
          return;
        }

        const roomChannel = `room:${room.id}`;
        await socket.join(roomChannel);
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

        ack?.({ ok: true, roomId: room.id });
      } catch {
        ack?.({ ok: false, error: 'Unable to join room channel.' });
      }
    });

    socket.on('room:leave', async (roomId) => {
      if (typeof roomId === 'string' && roomId) {
        await socket.leave(`room:${roomId}`);
      } else if (socket.data.activeRoomChannel) {
        await socket.leave(socket.data.activeRoomChannel);
        socket.data.activeRoomChannel = null;
      }
    });

    socket.on('disconnect', async () => {
      const roomId = socket.data.activeRoomId;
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
