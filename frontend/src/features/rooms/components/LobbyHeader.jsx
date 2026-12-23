import { Link } from 'react-router-dom';
import { ROOM_ROLES } from '../roomConstants';

function LobbyHeader({
  room,
  role,
  readiness,
  isTemporaryData,
  onLeaveOrClose,
  apiUnavailable = false,
}) {
  const isHost = role === ROOM_ROLES.HOST;
  const statusLabel = readiness.canStart
    ? 'Ready to Start'
    : isHost
      ? 'Waiting for Players'
      : 'Waiting for Host';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-400/15 bg-[#0B1120]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-auto min-h-[68px] py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: AA11 Logo + Subtle Back Link */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
            aria-label="Back to Auction Arena XI Dashboard"
          >
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-8 h-8 rounded-md object-contain bg-[#121B2E] border border-slate-400/20 p-0.5"
            />
            <span className="hidden sm:inline font-headline text-[16px] text-[#F8FAFC] tracking-wide">
              AA11
            </span>
          </Link>

          <span className="h-5 w-px bg-slate-400/20" aria-hidden="true" />

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
        </div>

        {/* Center: Room Name, Clean Status Pill, Concise Metadata */}
        <div className="flex flex-col items-start lg:items-center min-w-0 order-3 lg:order-2 w-full lg:w-auto">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-[20px] sm:text-[22px] leading-tight text-[#F8FAFC] tracking-tight truncate">
              {room.roomName}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                readiness.canStart
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#4ADE80]'
                  : 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#7DD3FC]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full pulse-dot ${
                  readiness.canStart ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'
                }`}
                aria-hidden="true"
              />
              {statusLabel}
            </span>
          </div>

          <p className="mt-0.5 text-[13px] text-[#94A3B8] flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span>
              Host: <strong className="font-medium text-[#CBD5E1]">@{room.hostUsername}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600">•</span>
            <span className="tabular-nums">
              {readiness.totalActive} / {room.maxParticipants} Joined
            </span>
            <span aria-hidden="true" className="text-slate-600">•</span>
            <span className={`tabular-nums font-medium ${readiness.allReady ? 'text-[#4ADE80]' : 'text-[#7DD3FC]'}`}>
              {readiness.readyCount} / {readiness.totalActive} Ready
            </span>
          </p>
        </div>

        {/* Right: Quiet Preview Chip + Clean Coral Action */}
        <div className="flex items-center gap-2.5 order-2 lg:order-3 shrink-0">
          {isTemporaryData && (
            <span
              title="Temporary static Host preview — room backend APIs are not connected yet"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-600/50 text-[12px] font-medium text-[#CBD5E1]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#94A3B8]" aria-hidden="true" />
              Preview Mode
            </span>
          )}

          <button
            type="button"
            onClick={onLeaveOrClose}
            aria-disabled={apiUnavailable}
            title={
              apiUnavailable
                ? 'Room APIs are not connected yet'
                : isHost
                  ? 'Close this private room'
                  : 'Leave this room'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/35 text-[#FCA5A5] hover:bg-[#EF4444]/20 hover:border-[#EF4444]/55 text-[13px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
              {isHost ? 'close' : 'logout'}
            </span>
            <span>{isHost ? 'Close Room' : 'Leave Room'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export default LobbyHeader;
