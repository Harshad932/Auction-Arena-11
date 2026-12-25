import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  ACTIVE_ROOM_STATUSES,
} from '../modules/rooms/rooms.constants.js';
import { isUuid, normalizeRoomIdentifier } from '../modules/rooms/rooms.validation.js';

let ioInstance = null;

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
      origin: env.clientUrl,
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

    socket.on('disconnect', () => {
      // Socket.IO automatically removes disconnected sockets from rooms.
    });
  });

  ioInstance = io;
  return io;
}
