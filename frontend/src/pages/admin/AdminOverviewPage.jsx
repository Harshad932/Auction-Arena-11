import { useState } from 'react';
import { useGetAdminOverviewQuery } from '../../features/admin/adminApi';

function KpiCard({ label, value, sub, accent = 'text-sky-300' }) {
  return (
    <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-1">
      <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">{label}</span>
      <span className={`font-headline text-2xl tabular-nums ${accent}`}>{value}</span>
      {sub ? <span className="text-xs text-slate-400">{sub}</span> : null}
    </div>
  );
}

function formatDuration(sec) {
  if (!sec || sec <= 0) return '—';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m ${rem}s`;
}

function MiniBarChart({ data = [], metricKey, colorClass = 'bg-sky-400', title }) {
  const max = Math.max(1, ...data.map((d) => Number(d[metricKey]) || 0));
  return (
    <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <span className="text-[11px] font-mono text-slate-400">Peak: {max}</span>
      </div>
      <div className="h-32 flex items-end gap-1 pt-2">
        {data.map((d) => {
          const val = Number(d[metricKey]) || 0;
          const pct = Math.max(val > 0 ? 6 : 2, Math.round((val / max) * 100));
          return (
            <div
              key={d.date}
              title={`${d.date}: ${val}`}
              className="flex-1 h-full flex items-end group"
            >
              <div
                style={{ height: `${pct}%` }}
                className={`w-full rounded-t-sm transition-opacity ${
                  val > 0 ? colorClass : 'bg-slate-800'
                } group-hover:opacity-80`}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] font-mono text-slate-500">
        <span>{data[0]?.date || ''}</span>
        <span>{data[data.length - 1]?.date || ''}</span>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading, isError, refetch, isFetching } = useGetAdminOverviewQuery(days, {
    pollingInterval: 15000,
  });

  if (isLoading) {
    return <div className="text-slate-400 font-mono text-sm">Loading analytics...</div>;
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-5 text-rose-200 flex items-center justify-between">
        <span>Failed to load analytics overview.</span>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { live, traffic, gameplay, funnel, trend } = data;
  const maxPageViews = Math.max(1, ...(traffic.topPages || []).map((p) => p.views));
  const maxRoomSize = Math.max(1, ...(gameplay.roomSizeDistribution || []).map((s) => s.count));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
            Overview &amp; Analytics
          </h1>
          <p className="text-sm text-slate-400">
            Live status, traffic, gameplay volume, and conversion funnel (auto-refreshes every 15s)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[7, 14, 30, 60].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                days === d
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-[#0b1526] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {d}d
            </button>
          ))}
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
          >
            {isFetching ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* A. Live Right Now */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          Live Right Now
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Users Online"
            value={live.uniqueUsersOnline}
            sub={`${live.totalSockets} active socket(s)`}
            accent="text-emerald-300"
          />
          <KpiCard
            label="Users In Rooms"
            value={live.usersInRooms.total}
            sub={`Lobby ${live.usersInRooms.lobby} • Live ${live.usersInRooms.liveAuction} • XI ${live.usersInRooms.playingXi} • Eval ${live.usersInRooms.evaluating}`}
            accent="text-sky-300"
          />
          <KpiCard
            label="Active Rooms"
            value={live.activeRoomsTotal}
            sub={`Wait ${live.roomsByStatus.WAITING + live.roomsByStatus.READY} • Live ${live.roomsByStatus.LIVE + live.roomsByStatus.PAUSED} • Post ${live.roomsByStatus.COMPLETED + live.roomsByStatus.EVALUATING}`}
            accent="text-amber-300"
          />
          <KpiCard
            label="Avg Players / Live Room"
            value={live.avgPlayersPerLiveRoom}
            sub={`${gameplay.playerPool.active}/${gameplay.playerPool.total} active players in pool`}
            accent="text-white"
          />
        </div>
      </section>

      {/* B. Site Visits & Growth */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-sky-300">
          Site Visits &amp; Account Growth
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard
            label="Page Visits (Today)"
            value={traffic.pageViews.today}
            sub={`Yest ${traffic.pageViews.yesterday} • 7d ${traffic.pageViews.last7Days} • Mo ${traffic.pageViews.thisMonth}`}
          />
          <KpiCard
            label="Unique Visitors (Today)"
            value={traffic.uniqueVisitors.today}
            sub={`7d ${traffic.uniqueVisitors.last7Days} • 30d ${traffic.uniqueVisitors.last30Days} • All ${traffic.uniqueVisitors.allTime}`}
            accent="text-amber-300"
          />
          <KpiCard
            label="New Accounts"
            value={traffic.newAccounts.today}
            sub={`7d ${traffic.newAccounts.last7Days} • Mo ${traffic.newAccounts.thisMonth} • Total ${traffic.newAccounts.totalRegisteredUsers}`}
            accent="text-emerald-300"
          />
          <KpiCard
            label="DAU / WAU / MAU"
            value={`${traffic.activeAccounts.dau} / ${traffic.activeAccounts.wau} / ${traffic.activeAccounts.mau}`}
            sub="Distinct signed-in accounts"
            accent="text-purple-300"
          />
        </div>
      </section>

      {/* Daily Trend Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <MiniBarChart
          title={`Daily Page Views (${days}d)`}
          data={trend}
          metricKey="pageViews"
          colorClass="bg-sky-400"
        />
        <MiniBarChart
          title={`Daily Unique Visitors (${days}d)`}
          data={trend}
          metricKey="uniqueVisitors"
          colorClass="bg-amber-400"
        />
        <MiniBarChart
          title={`New Accounts (${days}d)`}
          data={trend}
          metricKey="newAccounts"
          colorClass="bg-emerald-400"
        />
        <MiniBarChart
          title={`Bids Placed (${days}d)`}
          data={trend}
          metricKey="bidsPlaced"
          colorClass="bg-indigo-400"
        />
      </div>

      {/* C. Gameplay Usage */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-amber-300">
          Gameplay Usage (Persisted Across Room Cleanup)
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Rooms Created"
            value={gameplay.roomsCreated.allTime}
            sub={`Today ${gameplay.roomsCreated.today} • Mo ${gameplay.roomsCreated.thisMonth}`}
          />
          <KpiCard
            label="Auctions"
            value={gameplay.auctionsCompleted}
            sub={`Started ${gameplay.auctionsStarted} • Abandoned ${gameplay.auctionsAbandoned}`}
            accent="text-emerald-300"
          />
          <KpiCard
            label="Bids Placed"
            value={gameplay.bidsPlaced.allTime}
            sub={`Today ${gameplay.bidsPlaced.today} • Mo ${gameplay.bidsPlaced.thisMonth}`}
            accent="text-amber-300"
          />
          <KpiCard
            label="Lots Resolved"
            value={gameplay.lots.sold}
            sub={`Sold ${gameplay.lots.sold} • Unsold ${gameplay.lots.unsold} • Skip ${gameplay.lots.skipped}`}
            accent="text-white"
          />
          <KpiCard
            label="Avg Auction Duration"
            value={formatDuration(gameplay.avgAuctionDurationSec)}
            sub={`XIs: ${gameplay.playingXis.locked} locked / ${gameplay.playingXis.forfeited} forfeit`}
            accent="text-sky-300"
          />
        </div>
      </section>

      {/* Funnel, Top Pages & Room Sizes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-white">Conversion Funnel (All-Time)</h3>
          <div className="flex flex-col gap-2.5">
            {funnel.map((step) => (
              <div key={step.label} className="flex flex-col gap-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{step.label}</span>
                  <span className="font-mono text-white">
                    {step.count} <span className="text-slate-400">({step.pct}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
                    style={{ width: `${Math.min(100, Math.max(step.count > 0 ? 4 : 0, step.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-white">Top Pages (Last 30 Days)</h3>
          {traffic.topPages.length === 0 ? (
            <p className="text-xs text-slate-400">No page views recorded yet.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {traffic.topPages.map((p) => (
                <div key={p.path} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs gap-2">
                    <span className="font-mono text-slate-300 truncate">{p.path}</span>
                    <span className="font-mono text-amber-300 shrink-0">{p.views}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-400"
                      style={{ width: `${Math.round((p.views / maxPageViews) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-white">Room Size &amp; AI Split</h3>
          <div className="flex flex-col gap-2">
            {gameplay.roomSizeDistribution.map((s) => (
              <div key={s.label} className="flex items-center gap-2 text-xs">
                <span className="w-16 text-slate-300 shrink-0">{s.label}</span>
                <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${Math.round((s.count / maxRoomSize) * 100)}%` }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-slate-200">{s.count}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 mt-1 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-900/70 p-2">
              <div className="text-[10px] font-mono text-slate-400">GEMINI</div>
              <div className="text-sm font-mono text-sky-300">{gameplay.aiEvaluations.gemini}</div>
            </div>
            <div className="rounded-lg bg-slate-900/70 p-2">
              <div className="text-[10px] font-mono text-slate-400">GROQ</div>
              <div className="text-sm font-mono text-amber-300">{gameplay.aiEvaluations.groq}</div>
            </div>
            <div className="rounded-lg bg-slate-900/70 p-2">
              <div className="text-[10px] font-mono text-slate-400">FALLBACK</div>
              <div className="text-sm font-mono text-rose-300">{gameplay.aiEvaluations.fallback}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
