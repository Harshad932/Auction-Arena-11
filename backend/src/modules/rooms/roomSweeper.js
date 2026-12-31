import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { emitToRoom } from '../../sockets/index.js';
import { recordSweeperRun } from '../../utils/systemTelemetry.js';
import { incrementDailyMetrics } from '../analytics/analytics.service.js';
import { clearAuctionTimer } from '../auction/auction.scheduler.js';
import {
  acquireAuctionLock,
  advanceRoomPhase,
  clearCloseVoteTx,
  clearHostVoteTimer,
  resolveHostTransferVote,
} from '../auction/auction.service.js';
import {
  acquireSquadLock,
  enforcePlayingXiDeadlineTx,
  runAiEvaluationJob,
} from '../squad/squad.service.js';
import { autoTransferDisconnectedHost } from './rooms.service.js';
import {
  ACTIVE_PARTICIPANT_STATUSES,
  HOST_DISCONNECT_GRACE_MS,
  ROOM_CLEANUP_GRACE_MS,
  STALE_LIVE_TIMEOUT_MS,
  STALE_LOBBY_TIMEOUT_MS,
} from './rooms.constants.js';

const SWEEP_INTERVAL_MS = 60 * 1000;
const SESSION_PRUNE_INTERVAL_MS = 60 * 60 * 1000;
const REVOKED_SESSION_RETENTION_MS = Math.max(env.refreshTtlMs, 7 * 24 * 60 * 60 * 1000);
let sweeperInterval = null;
let sweepInProgress = false;
let lastSessionPruneAt = 0;

/**
 * Runs on server startup and every 60 seconds:
 * 1) Deletes rooms whose 30-minute cleanup_after grace window has expired.
 * 2) Enforces the 10-minute Playing XI selection deadline (auto-lock valid draft or forfeit).
 * 3) Expires stale 30-second close-room votes without >50% YES.
 * 4) Closes abandoned lobby / live rooms and releases orphaned ACTIVE memberships
 *    so users are never permanently trapped by the One Active Room index.
 * 5) Prunes expired refresh sessions and revoked sessions older than 7 days (hourly + startup).
 */
export async function runRoomSweep() {
  if (sweepInProgress) return;
  sweepInProgress = true;
  const sweepStartedMs = Date.now();
  let sweepError = null;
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
    //    - CLOSED / CLEANUP rooms: delete once cleanupAfter <= NOW().
    //    - COMPLETED / EVALUATING rooms: ONLY delete once cleanupAfter <= NOW() AND 0 active participants remain!
    const expiredRooms = await prisma.room.findMany({
      where: {
        cleanupAfter: { not: null, lte: now },
        status: { in: ['CLOSED', 'CLEANUP', 'COMPLETED', 'EVALUATING'] },
      },
      select: { id: true, roomCode: true, status: true },
      take: 50,
    });
    for (const roomRef of expiredRooms) {
      try {
        const deleted = await prisma.$transaction(async (tx) => {
          await acquireSquadLock(tx, roomRef.id);
          const fresh = await tx.room.findUnique({
            where: { id: roomRef.id },
            select: { id: true, status: true, cleanupAfter: true },
          });
          if (!fresh || !fresh.cleanupAfter || fresh.cleanupAfter.getTime() > now.getTime()) {
            return false;
          }
          if (fresh.status === 'COMPLETED' || fresh.status === 'EVALUATING') {
            const activeCount = await tx.roomParticipant.count({
              where: {
                roomId: fresh.id,
                status: { in: ACTIVE_PARTICIPANT_STATUSES },
                leftPostAuctionAt: null,
              },
            });
            if (activeCount > 0) {
              // Players are still inside — cancel cleanup deadline until all leave.
              await tx.room.update({
                where: { id: fresh.id },
                data: { cleanupAfter: null },
              });
              return false;
            }
          }
          await tx.room.delete({ where: { id: fresh.id } });
          return true;
        });
        if (deleted) {
          clearAuctionTimer(roomRef.id);
          console.log(`[room-sweeper] cleaned up expired room #${roomRef.roomCode}`);
        }
      } catch (err) {
        console.error(`[room-sweeper] cleanup failed for #${roomRef.roomCode}:`, err.message);
      }
    }

    // 3) Enforce 10-minute Playing XI deadlines on COMPLETED rooms (locked + re-fetched inside transaction).
    const xiRoomRefs = await prisma.room.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { xiDeadlineAt: null },
          { xiDeadlineAt: { lte: now } },
        ],
      },
      select: { id: true, roomCode: true },
      orderBy: [{ xiDeadlineAt: 'asc' }, { updatedAt: 'asc' }],
      take: 50,
    });
    for (const roomRef of xiRoomRefs) {
      try {
        const changed = await prisma.$transaction(async (tx) => {
          await acquireSquadLock(tx, roomRef.id);
          const freshRoom = await tx.room.findUnique({
            where: { id: roomRef.id },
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
          });
          if (!freshRoom || freshRoom.status !== 'COMPLETED') return false;
          return enforcePlayingXiDeadlineTx(tx, freshRoom, now);
        });
        if (changed) {
          emitToRoom(roomRef.id, 'squad:updated', {
            roomCode: roomRef.roomCode,
            timestamp: Date.now(),
          });
        }
      } catch (err) {
        console.error(`[room-sweeper] XI deadline check failed for #${roomRef.roomCode}:`, err.message);
      }
    }

    // 3b) Recover AI evaluations stuck in PENDING > 90s (e.g., server restarted mid-evaluation).
    const staleEvalCutoff = new Date(now.getTime() - 90 * 1000);
    const pendingEvalRefs = await prisma.aiEvaluation.findMany({
      where: {
        status: 'PENDING',
        startedAt: { lte: staleEvalCutoff },
        room: { status: 'EVALUATING' },
      },
      select: { roomId: true },
      take: 20,
    });
    for (const ref of pendingEvalRefs) {
      runAiEvaluationJob(ref.roomId).catch((err) => {
        console.error(`[room-sweeper] AI eval recovery failed for ${ref.roomId}:`, err.message);
      });
    }

    // 4) Clear expired 30-second close-room votes inside the auction lock.
    //    Only emit auction:closeVoteResult if the room is still LIVE or PAUSED.
    const expiredVoteRefs = await prisma.auctionSession.findMany({
      where: {
        closeVoteEndsAt: { not: null, lte: now },
      },
      select: { id: true, roomId: true },
    });
    for (const ref of expiredVoteRefs) {
      try {
        const outcome = await prisma.$transaction(async (tx) => {
          await acquireAuctionLock(tx, ref.roomId);
          const sess = await tx.auctionSession.findUnique({
            where: { id: ref.id },
            include: { room: { select: { id: true, roomCode: true, status: true } } },
          });
          if (!sess || !sess.closeVoteEndsAt || sess.closeVoteEndsAt.getTime() > now.getTime()) {
            return null;
          }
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
          emitToRoom(outcome.roomId, 'auction:updated', {
            roomCode: outcome.roomCode,
            timestamp: Date.now(),
          });
        }
      } catch (err) {
        console.error(`[room-sweeper] vote expiry failed for room ${ref.roomId}:`, err.message);
      }
    }

    // 4b) Resolve expired 30-second AFK host-transfer votes (majority of non-host YES after 30s transfers host).
    const expiredHostVoteRefs = await prisma.auctionSession.findMany({
      where: {
        hostVoteEndsAt: { not: null, lte: now },
      },
      select: { roomId: true },
    });
    for (const ref of expiredHostVoteRefs) {
      await resolveHostTransferVote(ref.roomId).catch((err) => {
        console.error(`[room-sweeper] host vote resolve failed for room ${ref.roomId}:`, err.message);
      });
    }

    // 4c) Belt-and-suspenders: auto-transfer host if DISCONNECTED >= 90s (e.g., after server restart).
    const hostDisconnectCutoff = new Date(now.getTime() - HOST_DISCONNECT_GRACE_MS);
    const disconnectedHostRows = await prisma.roomParticipant.findMany({
      where: {
        status: 'DISCONNECTED',
        disconnectedAt: { not: null, lte: hostDisconnectCutoff },
        leftPostAuctionAt: null,
        room: {
          status: { in: ['WAITING', 'READY', 'LIVE', 'PAUSED', 'COMPLETED', 'EVALUATING'] },
        },
      },
      select: { roomId: true, userId: true, room: { select: { hostUserId: true } } },
      take: 50,
    });
    for (const row of disconnectedHostRows) {
      if (row.room.hostUserId === row.userId) {
        await autoTransferDisconnectedHost(row.roomId, row.userId).catch((err) => {
          console.error(`[room-sweeper] disconnected host transfer failed for ${row.roomId}:`, err.message);
        });
      }
    }

    // 4d) Recover overdue unpaused live auction sessions (e.g., if a timer failed or restarted mid-lot).
    const overdueCutoff = new Date(now.getTime() - 2000);
    const overdueSessions = await prisma.auctionSession.findMany({
      where: {
        isPaused: false,
        phase: { not: 'COMPLETED' },
        phaseEndsAt: { not: null, lte: overdueCutoff },
        room: { status: 'LIVE' },
      },
      select: { roomId: true, room: { select: { roomCode: true } } },
      take: 50,
    });
    for (const overdue of overdueSessions) {
      await advanceRoomPhase(overdue.roomId).catch((err) => {
        console.error(
          `[room-sweeper] overdue phase advance failed for #${overdue.room.roomCode}:`,
          err.message
        );
      });
    }

    // 5) Sweep abandoned lobby rooms (WAITING/READY untouched > 12h) — locked & re-checked per room.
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
      try {
        const closed = await prisma.$transaction(async (tx) => {
          await acquireAuctionLock(tx, room.id);
          const fresh = await tx.room.findUnique({
            where: { id: room.id },
            select: { id: true, status: true, updatedAt: true },
          });
          if (
            !fresh ||
            (fresh.status !== 'WAITING' && fresh.status !== 'READY') ||
            fresh.updatedAt.getTime() >= staleLobbyCutoff.getTime()
          ) {
            return false;
          }
          await tx.roomParticipant.updateMany({
            where: { roomId: fresh.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
            data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
          });
          await tx.room.update({
            where: { id: fresh.id },
            data: {
              status: 'CLOSED',
              completedAt: now,
              cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
            },
          });
          return true;
        });
        if (closed) {
          console.log(`[room-sweeper] closed stale lobby #${room.roomCode}`);
        }
      } catch (err) {
        console.error(`[room-sweeper] stale lobby sweep failed for #${room.roomCode}:`, err.message);
      }
    }

    // 6) Sweep stale LIVE/PAUSED rooms with 0 active members or idle > 6h — locked & re-checked per room.
    const staleLiveCutoff = new Date(now.getTime() - STALE_LIVE_TIMEOUT_MS);
    const liveRooms = await prisma.room.findMany({
      where: { status: { in: ['LIVE', 'PAUSED'] } },
      select: { id: true, roomCode: true },
      take: 50,
    });
    for (const room of liveRooms) {
      try {
        const closed = await prisma.$transaction(async (tx) => {
          await acquireAuctionLock(tx, room.id);
          const fresh = await tx.room.findUnique({
            where: { id: room.id },
            include: {
              participants: {
                where: { status: { in: ACTIVE_PARTICIPANT_STATUSES } },
                select: { id: true },
              },
              auctionSession: { select: { updatedAt: true } },
            },
          });
          if (!fresh || (fresh.status !== 'LIVE' && fresh.status !== 'PAUSED')) {
            return false;
          }
          const lastActivity = fresh.auctionSession?.updatedAt || fresh.updatedAt;
          const isAbandoned =
            fresh.participants.length === 0 || lastActivity.getTime() < staleLiveCutoff.getTime();
          if (!isAbandoned) return false;

          await clearCloseVoteTx(tx, fresh.id);
          await tx.roomParticipant.updateMany({
            where: { roomId: fresh.id, status: { in: ACTIVE_PARTICIPANT_STATUSES } },
            data: { status: 'LEFT', ready: false, leftPostAuctionAt: now },
          });
          await tx.room.update({
            where: { id: fresh.id },
            data: {
              status: 'CLOSED',
              completedAt: now,
              cleanupAfter: new Date(now.getTime() + ROOM_CLEANUP_GRACE_MS),
            },
          });
          return true;
        });
        if (closed) {
          clearAuctionTimer(room.id);
          clearHostVoteTimer(room.id);
          void incrementDailyMetrics({ auctionsAbandoned: 1 });
          emitToRoom(room.id, 'room:closed', {
            roomCode: room.roomCode,
            reason: 'ABANDONED',
          });
          console.log(`[room-sweeper] closed abandoned live room #${room.roomCode}`);
        }
      } catch (err) {
        console.error(`[room-sweeper] stale live sweep failed for #${room.roomCode}:`, err.message);
      }
    }

    // 7) Prune expired refresh sessions and revoked sessions older than 7 days (on startup + hourly).
    if (now.getTime() - lastSessionPruneAt >= SESSION_PRUNE_INTERVAL_MS) {
      const revokedCutoff = new Date(now.getTime() - REVOKED_SESSION_RETENTION_MS);
      const pruned = await prisma.refreshSession.deleteMany({
        where: {
          OR: [
            { expiresAt: { lte: now } },
            { revokedAt: { not: null, lt: revokedCutoff } },
          ],
        },
      });
      lastSessionPruneAt = now.getTime();
      if (pruned.count > 0) {
        console.log(`[room-sweeper] pruned ${pruned.count} expired/old revoked refresh session(s)`);
      }
    }
  } catch (err) {
    sweepError = err.message;
    console.error('[room-sweeper] sweep error:', err.message);
  } finally {
    recordSweeperRun({
      durationMs: Date.now() - sweepStartedMs,
      status: sweepError ? 'ERROR' : 'OK',
      error: sweepError,
    });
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
