const timersByRoomId = new Map();

export function clearAuctionTimer(roomId) {
  if (!roomId) return;
  const existing = timersByRoomId.get(roomId);
  if (existing) {
    clearTimeout(existing);
    timersByRoomId.delete(roomId);
  }
}

export function scheduleAuctionTimer(roomId, targetTimeMs, callback) {
  clearAuctionTimer(roomId);
  if (!roomId) return;
  const delay = Math.max(0, Math.min(targetTimeMs - Date.now(), 60 * 60 * 1000));
  const timer = setTimeout(async () => {
    timersByRoomId.delete(roomId);
    try {
      await callback(roomId);
    } catch (err) {
      console.error(`[auction-scheduler] transition failed for room ${roomId}:`, err);
    }
  }, delay);
  timersByRoomId.set(roomId, timer);
}
