import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ARENA_COLORS } from '../arenaLobbyData';

function ArenaBackdrop({ imageSrc, imageAlt, scrimClass, sparkStep = 37 }) {
  const sparks = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        size: i % 3 === 0 ? 3 : 2,
        left: `${(i * sparkStep) % 100}%`,
        color: i % 2 === 0 ? '#00D4FF' : '#F8FAFC',
        duration: `${5 + (i % 5)}s`,
        delay: `${(i * 0.4) % 4}s`,
      })),
    [sparkStep]
  );

  return (
    <div className="fixed inset-0 z-0 pointer-events-none">
      <img
        src={imageSrc}
        alt={imageAlt}
        className="w-full h-full object-cover object-center opacity-75"
      />
      <div className={`${scrimClass} absolute inset-0`} />
      <div className="absolute inset-0 overflow-hidden">
        {sparks.map((s) => (
          <span
            key={s.id}
            className="arena-spark"
            style={{
              width: `${s.size}px`,
              height: `${s.size}px`,
              left: s.left,
              backgroundColor: s.color,
              '--dur': s.duration,
              '--delay': s.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ArenaHudHeader({
  roomName = 'CHAMPIONS NIGHT',
  hostUsername = '@harshad',
  slots,
  readyCount,
  totalCount,
  isHost = false,
  onCloseRoom,
  onLeaveRoom,
  disableExit = false,
}) {
  const circumference = 69.1;
  const allReady = totalCount >= 2 && readyCount === totalCount;
  const dashOffset = totalCount > 0 ? circumference * (1 - readyCount / totalCount) : circumference;

  return (
    <header className="relative z-50 shrink-0 bg-[#050912]/82 backdrop-blur-md border-b border-[#00D4FF]/20">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-12 sm:h-14 flex items-center justify-between gap-3">
        {/* Left: Back + Logo + Room Name */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            to="/dashboard"
            className="chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0D1629] border border-[#00D4FF]/30 text-[#CBD5E1] hover:text-[#00D4FF] transition-colors shrink-0"
            aria-label="Back to Dashboard"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-mono text-[12px] uppercase hidden sm:inline">LOBBY</span>
          </Link>
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-sm object-contain bg-[#08101E] border border-[#00D4FF]/30 p-0.5 shrink-0"
          />
          <span className="font-headline text-[17px] sm:text-[20px] text-[#F8FAFC] tracking-wide uppercase truncate">
            {roomName}
          </span>
          <span className="chamfer-sm hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] font-mono text-[11px] uppercase shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00D4FF]" aria-hidden="true" />
            <span>LOBBY LIVE</span>
          </span>
        </div>

        {/* Right: Host Chip + 10 Pips + Readiness Ring + Close / Leave */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="chamfer-sm hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0D1629] border border-[#38BDF8]/30 text-[#CBD5E1] font-mono text-[12px]">
            <span className="material-symbols-outlined text-[14px] text-[#00D4FF]" aria-hidden="true">
              shield_person
            </span>
            <span>HOST {hostUsername}</span>
          </span>

          <div
            className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 bg-[#0D1629] border border-[#38BDF8]/20 chamfer-sm"
            title={`${totalCount} of 10 Franchises Seated`}
          >
            {Array.from({ length: 10 }, (_, idx) => {
              const slot = slots[idx];
              const pipColor = slot
                ? slot.color && ARENA_COLORS[slot.color]
                  ? ARENA_COLORS[slot.color].hex
                  : '#00D4FF'
                : '#1E293B';
              return (
                <span
                  key={idx}
                  className="w-2 h-3"
                  style={{ backgroundColor: pipColor }}
                />
              );
            })}
            <span className="ml-1.5 font-mono text-[12px] text-[#F8FAFC] tabular-nums">
              {totalCount}/10
            </span>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#0D1629] border border-[#00D4FF]/30 chamfer-sm">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 -rotate-90" viewBox="0 0 28 28" aria-hidden="true">
              <circle cx="14" cy="14" r="11" fill="none" stroke="#1E293B" strokeWidth="3" />
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke={allReady ? '#00E676' : '#00D4FF'}
                strokeWidth="3"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset.toFixed(1)}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 400ms ease, stroke 300ms ease' }}
              />
            </svg>
            <span className="font-mono text-[12px] text-[#F8FAFC] tabular-nums">
              {readyCount}/{totalCount}
            </span>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={disableExit}
              onClick={onCloseRoom}
              className="chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/50 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono text-[11px] sm:text-[12px] uppercase"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                power_settings_new
              </span>
              <span className="hidden sm:inline">CLOSE ROOM</span>
            </button>
          ) : onLeaveRoom ? (
            <button
              type="button"
              disabled={disableExit}
              onClick={onLeaveRoom}
              className="chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/50 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-mono text-[11px] sm:text-[12px] uppercase"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                logout
              </span>
              <span className="hidden sm:inline">LEAVE</span>
            </button>
          ) : (
            <Link
              to="/dashboard"
              className="chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/50 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white transition-colors font-mono text-[11px] sm:text-[12px] uppercase"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                logout
              </span>
              <span className="hidden sm:inline">LEAVE</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export { ArenaBackdrop, ArenaHudHeader };
