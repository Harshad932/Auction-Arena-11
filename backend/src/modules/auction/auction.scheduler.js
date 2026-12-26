const timersByRoomId = new Map();
const MAX_RETRY_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 1000;

export function clearAuctionTimer(roomId) {
  if (!roomId) return;
  const existing = timersByRoomId.get(roomId);
  if (existing) {
    clearTimeout(existing);
    timersByRoomId.delete(roomId);
  }
}

export function scheduleAuctionTimer(roomId, targetTimeMs, callback, attempt = 0) {
  clearAuctionTimer(roomId);
  if (!roomId) return;
  const delay = Math.max(0, Math.min(targetTimeMs - Date.now(), 60 * 60 * 1000));
  const timer = setTimeout(async () => {
    timersByRoomId.delete(roomId);
    try {
      await callback(roomId);
    } catch (err) {
      console.error(
        `[auction-scheduler] transition failed for room ${roomId} (attempt ${attempt + 1}/${MAX_RETRY_ATTEMPTS + 1}):`,
        err
      );
      // Do not overwrite a newer timer if callback already scheduled one.
      if (!timersByRoomId.has(roomId) && attempt < MAX_RETRY_ATTEMPTS) {
        const retryDelayMs = BASE_RETRY_DELAY_MS * 2 ** attempt;
        scheduleAuctionTimer(roomId, Date.now() + retryDelayMs, callback, attempt + 1);
      }
    }
  }, delay);
  timer.unref?.();
  timersByRoomId.set(roomId, timer);
}
