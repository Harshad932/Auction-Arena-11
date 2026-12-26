import { prisma } from '../../config/prisma.js';
import { emitToRoom } from '../../sockets/index.js';
import { clearAuctionTimer } from '../auction/auction.scheduler.js';
import { enforcePlayingXiDeadlineTx } from '../squad/squad.service.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  ROOM_CLEANUP_GRACE_MS,
  STALE_LIVE_TIMEOUT_MS,
  STALE_LOBBY_TIMEOUT_MS,
} from './rooms.constants.js';

const SWEEP_INTERVAL_MS = 60 * 1000;
let sweeperInterval = null;
let sweepInProgress = false;

/**
 * Runs on server startup and every 60 seconds:
 * 1) Deletes rooms whose 30-minute cleanup_after grace window has expired.
 * 2) Enforces the 5-minute Playing XI selection deadline (auto-lock valid draft or forfeit).
 * 3) Expires stale 30-second close-room votes without >50% YES.
 * 4) Closes abandoned lobby / live rooms and releases orphaned ACTIVE memberships
 *    so users are never permanently trapped by the One Active Room index.
 */
export async function runRoomSweep() {
  if (sweepInProgress) return;
  sweepInProgress = true;
  const now = new Date();

  try {
    // 1) Release orphaned ACTIVE/DISCONNECTED memberships inside already CLOSED/CLEANUP rooms.
    const orphaned = await prisma.roomParticipant.updateMany({
      where: {
        status: { in: ACTIVE_PARTICIPANT_STATUSES },
        room: { status: { in: ['CLOSED', 'CLEANUP'] } },
      },
      data: {
        status: 'LEFT',
        ready: false,
        leftPostAuctionAt: now,
      },
    });
    if (orphaned.count > 0) {
      console.log(`[room-sweeper] released ${orphaned.count} orphaned active membership(s)`);
    }

    // 2) Delete expired rooms after their 30-minute cleanupAfter grace window.
    const expiredRooms = await prisma.room.findMany({
      where: {
        cleanupAfter: { not: null, lte: now },
        status: { in: ['CLOSED', 'CLEANUP', 'COMPLETED', 'EVALUATING'] },
      },
      select: { id: true, roomCode: true },
      take: 50,
    });
    for (const room of expiredRooms) {
      clearAuctionTimer(room.id);
      await prisma.room.delete({ where: { id: room.id } }).catch(() => {});
      console.log(`[room-sweeper] cleaned up expired room #${room.roomCode}`);
    }

    // 3) Enforce 5-minute Playing XI deadlines on COMPLETED rooms.
    const xiRooms = await prisma.room.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { xiDeadlineAt: null },
          { xiDeadlineAt: { lte: now } },
        ],
      },
      include: {
        participants: {
          include: {
            franchise: {
              include: {
                squadPlayers: { include: { player: true } },
                playingXi: true,
              },
            },
          },
        },
      },
      take: 50,
    });
    for (const room of xiRooms) {
      try {
        const changed = await prisma.$transaction((tx) =>
          enforcePlayingXiDeadlineTx(tx, room, now)
        );
        if (changed) {
          emitToRoom(room.id, 'squad:updated', {
            roomCode: room.roomCode,
            timestamp: Date.now(),
          });
        }
      } catch (err) {
        console.error(`[room-sweeper] XI deadline check failed for #${room.roomCode}:`, err.message);
      }
    }

    // 4) Clear expired 30-second close-room votes that failed to reach >50% majority.
    const expiredVotes = await prisma.auctionSession.findMany({
      where: {
        closeVoteEndsAt: { not: null, lte: now },
      },
      include: { room: { select: { id: true, roomCode: true } } },
    });
    for (const sess of expiredVotes) {
      await prisma.auctionSession.update({
        where: { id: sess.id },
        data: {
          closeVoteEndsAt: null,
          closeVoteInitiatedBy: null,
          closeVoteYesUserIds: [],
          closeVoteNoUserIds: [],
          version: { increment: 1 },
        },
      });
      emitToRoom(sess.room.id, 'auction:closeVoteResult', {
        roomCode: sess.room.roomCode,
        approved: false,
        reason: 'EXPIRED',
      });
      emitToRoom(sess.room.id, 'auction:updated', {
        roomCode: sess.room.roomCode,
        timestamp: Date.now(),
      });
    }

    // 5) Sweep abandoned lobby rooms (WAITING/READY untouched > 12h)
    const staleLobbyCutoff = new Date(now.getTime() - STALE_LOBBY_TIMEOUT_MS);
    const staleLobbies = await prisma.room.findMany({
      where: {
        status: { in: ['WAITING', 'READY'] },
        updatedAt: { lt: staleLobbyCutoff },
      },
      select: { id: true, roomCode: true },
      take: 50,
    });
    for (const room of staleLobbies) {
      await prisma.$transaction([
        prisma.roomParticipant.updateMany({
          where: { roomId: room.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
          data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
        }),
        prisma.room.update({
          where: { id: room.id },
          data: {
            status: 'CLOSED',
            completedAt: now,
            cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
          },
        }),
      ]);
      console.log(`[room-sweeper] closed stale lobby #${room.roomCode}`);
    }

    // 6) Sweep stale LIVE/PAUSED rooms with 0 active members or idle > 6h
    const staleLiveCutoff = new Date(now.getTime() - STALE_LIVE_TIMEOUT_MS);
    const liveRooms = await prisma.room.findMany({
      where: { status: { in: ['LIVE', 'PAUSED'] } },
      include: {
        participants: {
          where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
          select: { id: true },
        },
        auctionSession: { select: { updatedAt: true } },
      },
      take: 50,
    });
    for (const room of liveRooms) {
      const lastActivity = room.auctionSession?.updatedAt || room.updatedAt;
      const isAbandoned =
        room.participants.length === 0 || lastActivity.getTime() < staleLiveCutoff.getTime();
      if (!isAbandoned) continue;

      clearAuctionTimer(room.id);
      await prisma.$transaction([
        prisma.roomParticipant.updateMany({
          where: { roomId: room.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
          data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
        }),
        prisma.room.update({
          where: { id: room.id },
          data: {
            status: 'CLOSED',
            completedAt: now,
            cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
          },
        }),
      ]);
      emitToRoom(room.id, 'room:closed', {
        roomCode: room.roomCode,
        reason: 'ABANDONED',
      });
      console.log(`[room-sweeper] closed abandoned live room #${room.roomCode}`);
    }
  } catch (err) {
    console.error('[room-sweeper] sweep error:', err.message);
  } finally {
    sweepInProgress = false;
  }
}

export function startRoomSweeper() {
  if (sweeperInterval) return;
  sweeperInterval = setInterval(() => {
    runRoomSweep().catch((err) => console.error('[room-sweeper] interval error:', err.message));
  }, SWEEP_INTERVAL_MS);
  sweeperInterval.unref?.();
}

export function stopRoomSweeper() {
  if (sweeperInterval) {
    clearInterval(sweeperInterval);
    sweeperInterval = null;
  }
}
