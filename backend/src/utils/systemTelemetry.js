const MAX_RECENT_LOGS = 50;

const serverStartedAt = new Date();
const recentLogs = [];
let lastSweeperRun = {
  at: null,
  durationMs: null,
  status: 'PENDING',
  error: null,
};

export function getServerStartedAt() {
  return serverStartedAt;
}

export function getUptimeSeconds() {
  return Math.floor(process.uptime());
}

export function recordSweeperRun({ durationMs, status = 'OK', error = null }) {
  lastSweeperRun = {
    at: new Date().toISOString(),
    durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
    status,
    error: error ? String(error).slice(0, 300) : null,
  };
  if (status === 'ERROR' && error) {
    recordSystemLog('error', 'room-sweeper', String(error));
  }
}

export function getLastSweeperRun() {
  return lastSweeperRun;
}

export function recordSystemLog(level, source, message) {
  const safeLevel = level === 'error' ? 'error' : 'warn';
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    level: safeLevel,
    source: String(source || 'server').slice(0, 40),
    message: String(message || 'Unknown issue').slice(0, 320),
    at: new Date().toISOString(),
  };
  recentLogs.unshift(entry);
  if (recentLogs.length > MAX_RECENT_LOGS) {
    recentLogs.length = MAX_RECENT_LOGS;
  }
}

export function getRecentSystemLogs() {
  return [...recentLogs];
}
