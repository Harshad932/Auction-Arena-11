import { useGetAdminAiMetricsQuery } from '../../features/admin/adminApi';

export default function AdminAiPage() {
  const { data, isLoading, isError, refetch, isFetching } = useGetAdminAiMetricsQuery(undefined, {
    pollingInterval: 15000,
  });

  if (isLoading) {
    return <div className="text-slate-400 font-mono text-sm">Loading AI monitoring metrics...</div>;
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-5 text-rose-200">
        Failed to load AI monitoring metrics.
      </div>
    );
  }

  const { summary, byProvider, recentCalls } = data;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
            AI Evaluation Monitoring
          </h1>
          <p className="text-sm text-slate-400">
            Read-only tracking of AI call volume, average latency, failures, and fallback triggers
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
        >
          {isFetching ? 'Syncing...' : 'Refresh'}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase">Calls (30d)</div>
          <div className="font-headline text-2xl text-white">{summary.totalCalls30d}</div>
        </div>
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase">Calls (24h)</div>
          <div className="font-headline text-2xl text-sky-300">{summary.callsLast24h}</div>
        </div>
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase">Avg Latency</div>
          <div className="font-headline text-2xl text-amber-300">{summary.avgLatencyMs} ms</div>
        </div>
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase">Failures (30d)</div>
          <div className="font-headline text-2xl text-rose-300">{summary.failureCount30d}</div>
        </div>
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase">Fallbacks (30d)</div>
          <div className="font-headline text-2xl text-orange-300">{summary.fallbackCount30d}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {byProvider.map((p) => (
          <div key={p.provider} className="rounded-xl bg-[#0b1526] border border-slate-800 p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-headline text-lg uppercase text-white">{p.provider}</span>
              <span className="text-xs font-mono text-amber-300">{p.avgLatencyMs} ms avg</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="text-slate-400">Calls: <b className="text-white">{p.totalCalls}</b></div>
              <div className="text-slate-400">OK: <b className="text-emerald-300">{p.successCount}</b></div>
              <div className="text-slate-400">Failed: <b className="text-rose-300">{p.failureCount}</b></div>
              <div className="text-slate-400">Fallback: <b className="text-orange-300">{p.fallbackCount}</b></div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-[#0b1526] border border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 text-sm font-semibold text-white">
          Recent AI Evaluation Calls
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900/90 font-mono uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Provider</th>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Latency</th>
                <th className="px-4 py-2.5">Teams</th>
                <th className="px-4 py-2.5">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {recentCalls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    No AI evaluation calls logged yet.
                  </td>
                </tr>
              ) : (
                recentCalls.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2 font-mono text-slate-400 whitespace-nowrap">
                      {new Date(c.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2 font-mono uppercase text-white">{c.provider}</td>
                    <td className="px-4 py-2 font-mono text-slate-300">{c.model || '—'}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-mono border ${
                          c.status === 'SUCCESS'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : c.status === 'FALLBACK'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-amber-300">{c.latencyMs} ms</td>
                    <td className="px-4 py-2 font-mono text-slate-300">{c.teamCount}</td>
                    <td className="px-4 py-2 text-rose-300 max-w-xs truncate">{c.errorMessage || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
