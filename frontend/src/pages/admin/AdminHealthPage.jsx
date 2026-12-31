import { useGetAdminSystemHealthQuery } from '../../features/admin/adminApi';

function formatUptime(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  return `${m}m ${rem}s`;
}

export default function AdminHealthPage() {
  const { data, isLoading, isError, refetch, isFetching } = useGetAdminSystemHealthQuery(undefined, {
    pollingInterval: 10000,
  });

  if (isLoading) {
    return <div className="text-slate-400 font-mono text-sm">Checking system health...</div>;
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-5 text-rose-200">
        Unable to fetch system health telemetry.
      </div>
    );
  }

  const badgeClass =
    data.status === 'HEALTHY'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : data.status === 'DEGRADED'
        ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
        : 'bg-rose-500/15 text-rose-300 border-rose-500/40';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
              System Health
            </h1>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono border ${badgeClass}`}>
              {data.status}
            </span>
          </div>
          <p className="text-sm text-slate-400">
            Backend uptime, PostgreSQL &amp; Redis status, Socket.IO connections, room sweeper, and recent logs
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
        >
          {isFetching ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Backend Uptime</span>
          <span className="font-headline text-2xl text-white">{formatUptime(data.uptimeSeconds)}</span>
          <span className="text-[11px] text-slate-400 font-mono">
            Started {new Date(data.startedAt).toLocaleString()}
          </span>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase">PostgreSQL</span>
          <span
            className={`font-headline text-2xl uppercase ${
              data.database.status === 'connected' ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {data.database.status}
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            Latency: {data.database.latencyMs !== null ? `${data.database.latencyMs} ms` : '—'}
          </span>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Redis</span>
          <span
            className={`font-headline text-2xl uppercase ${
              data.redis.status === 'connected' ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {data.redis.status}
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            Latency: {data.redis.latencyMs !== null ? `${data.redis.latencyMs} ms` : '—'}
          </span>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-1">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Socket.IO</span>
          <span className="font-headline text-2xl text-sky-300">{data.sockets.totalSockets}</span>
          <span className="text-[11px] text-slate-400 font-mono">
            {data.sockets.uniqueUsersOnline} unique users • {data.sockets.roomSocketsCount} in rooms
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-white">Room Sweeper Last Run</h2>
          <div className="text-xs font-mono text-slate-300 flex flex-col gap-1">
            <div>Status: <b className={data.sweeper.status === 'OK' ? 'text-emerald-300' : 'text-rose-300'}>{data.sweeper.status}</b></div>
            <div>Last run: {data.sweeper.at ? new Date(data.sweeper.at).toLocaleString() : 'Not yet'}</div>
            <div>Duration: {data.sweeper.durationMs !== null ? `${data.sweeper.durationMs} ms` : '—'}</div>
            {data.sweeper.error ? <div className="text-rose-300">Error: {data.sweeper.error}</div> : null}
          </div>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-white">Node Process Memory</h2>
          <div className="text-xs font-mono text-slate-300 flex flex-col gap-1">
            <div>RSS: <b className="text-white">{data.memoryMb.rss} MB</b></div>
            <div>Heap Used: <b className="text-amber-300">{data.memoryMb.heapUsed} MB</b></div>
            <div>Heap Total: <b className="text-slate-200">{data.memoryMb.heapTotal} MB</b></div>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-[#0b1526] border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 text-sm font-semibold text-white">
          Recent Errors &amp; Warnings ({data.recentLogs.length})
        </div>
        <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
          {data.recentLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No warnings or errors recorded since server startup.
            </div>
          ) : (
            data.recentLogs.map((log) => (
              <div key={log.id} className="px-4 py-2.5 flex flex-wrap items-start gap-2.5 text-xs">
                <span
                  className={`px-2 py-0.5 rounded font-mono uppercase shrink-0 border ${
                    log.level === 'error'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                      : 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                  }`}
                >
                  {log.level}
                </span>
                <span className="font-mono text-sky-300 shrink-0">[{log.source}]</span>
                <span className="font-mono text-slate-400 shrink-0">
                  {new Date(log.at).toLocaleTimeString()}
                </span>
                <span className="text-slate-200 flex-1 min-w-[200px] break-words">{log.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
