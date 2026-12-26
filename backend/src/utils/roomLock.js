import crypto from 'node:crypto';

function roomLockKey(roomId) {
  const hash = crypto.createHash('sha256').update(`room:${roomId}`).digest();
  return hash.readBigInt64BE(0);
}

/**
 * Single unified PostgreSQL transaction-scoped advisory lock per room.
 * Shared across rooms, auction, squad, and roomSweeper so lifecycle transitions
 * and cleanup can never race across separate lock namespaces.
 */
export async function acquireRoomLock(tx, roomId) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${roomLockKey(roomId)})`;
}
