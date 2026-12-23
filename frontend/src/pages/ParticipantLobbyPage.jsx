import { useEffect, useRef, useState } from 'react';
import {
  ARENA_COLORS,
  ARENA_COLOR_LIST,
  INITIAL_PARTICIPANT_SLOTS,
  TAKEN_COLOR_KEYS,
} from '../features/rooms/arenaLobbyData';
import {
  ArenaBackdrop,
  ArenaHudHeader,
} from '../features/rooms/components/ArenaHudHeader';
import ArenaTotemStage from '../features/rooms/components/ArenaTotemStage';

const ROOM_CODE = '#AX-718';

function ParticipantLobbyPage() {
  const [slots, setSlots] = useState(INITIAL_PARTICIPANT_SLOTS);
  const [activeIndex, setActiveIndex] = useState(3);
  const [teamName, setTeamName] = useState('Royal Strikers');
  const [teamAbbr, setTeamAbbr] = useState('RS');
  const [selectedColor, setSelectedColor] = useState('emerald');
  const [isReady, setIsReady] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const totalCount = slots.length;
  const readyCount = slots.filter((slot) => slot.ready).length;
  const selectedColorMeta = ARENA_COLORS[selectedColor] || ARENA_COLORS.emerald;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Participant Arena Lobby';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.target.tagName === 'INPUT') return;
      if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length);
      } else if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slots.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slots.length]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  const updateOwnSlot = (patch) => {
    setSlots((prev) =>
      prev.map((slot, idx) => (idx === 3 ? { ...slot, ...patch } : slot))
    );
    setActiveIndex(3);
  };

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(ROOM_CODE);
    } catch {
      // Clipboard may be blocked in non-secure contexts.
    }
    showToast(`COPIED TO CLIPBOARD · ${ROOM_CODE}`);
  };

  const handleSelectColor = (colorKey) => {
    if (isReady || TAKEN_COLOR_KEYS.includes(colorKey)) return;
    setSelectedColor(colorKey);
    updateOwnSlot({ color: colorKey });
  };

  const handleNameChange = (event) => {
    const val = event.target.value;
    setTeamName(val);
    updateOwnSlot({ team: val.trim() || 'Royal Strikers' });
  };

  const handleAbbrChange = (event) => {
    const val = event.target.value.toUpperCase().slice(0, 3);
    setTeamAbbr(val);
    updateOwnSlot({ abbr: val.trim() || 'RS' });
  };

  const handleToggleReady = () => {
    const nextReady = !isReady;
    setIsReady(nextReady);
    const resolvedTeam = teamName.trim() || 'Royal Strikers';
    const resolvedAbbr = teamAbbr.trim().toUpperCase() || 'RS';
    updateOwnSlot({ ready: nextReady, team: resolvedTeam, abbr: resolvedAbbr });
    if (nextReady) {
      showToast(`${resolvedTeam} (${resolvedAbbr}) LOCKED IN READY`);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col relative overflow-x-clip bg-[#050912] text-[#F8FAFC] font-body">
      <ArenaBackdrop
        imageSrc="/images/arena_walkout_tunnel.jpg"
        imageAlt="Floodlit stadium walkout tunnel opening onto glowing night pitch"
        scrimClass="arena-tunnel-scrim"
        sparkStep={41}
      />

      <ArenaHudHeader
        roomName="CHAMPIONS NIGHT"
        hostUsername="@harshad"
        slots={slots}
        readyCount={readyCount}
        totalCount={totalCount}
        isHost={false}
      />

      <main className="relative z-10 flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 flex flex-col justify-center">
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-center">
          {/* Left/Center (8 cols): 3D Walkout Carousel + Waiting Radar Beacon */}
          <div className="lg:col-span-8 h-full min-h-0 flex flex-col items-center justify-center gap-2.5">
            <ArenaTotemStage
              slots={slots}
              activeIndex={activeIndex}
              onSelectIndex={setActiveIndex}
              onPrev={() => setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length)}
              onNext={() => setActiveIndex((prev) => (prev + 1) % slots.length)}
              compact
              ariaLabel="3D Franchise Walkout Carousel"
            />

            {/* Waiting for Host Radar Beacon */}
            <div className="shrink-0 chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/40 px-5 py-2.5 flex items-center gap-3.5 shadow-2xl">
              <div className="relative radar-wave w-8 h-8 rounded-full bg-[#00D4FF]/15 border border-[#00D4FF] text-[#00D4FF] inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  radar
                </span>
              </div>
              <div>
                <p className="font-headline text-[16px] text-[#F8FAFC] uppercase tracking-wider leading-tight">
                  WAITING FOR HOST TO START
                </p>
                <p className="font-mono text-[11px] text-[#00D4FF] tabular-nums">
                  {readyCount}/{totalCount} Franchises Ready
                </p>
              </div>
            </div>
          </div>

          {/* Right (4 cols): Compact Party Keycard (Code Only) + Franchise & 10-Colour Lock Dock */}
          <div className="lg:col-span-4 flex flex-col justify-center gap-2.5">
            {/* Compact Party Keycard (No Invite Link) */}
            <div className="w-full chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/40 p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest">
                  PARTY KEYCARD
                </span>
                <span className="font-mono text-[11px] text-[#CBD5E1]">Host Approval</span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#050912]/90 border border-[#00D4FF]/25 px-3 py-1.5 chamfer-sm">
                <span className="font-mono text-[16px] font-bold text-[#00D4FF] tabular-nums shrink-0">
                  {ROOM_CODE}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="chamfer-sm px-2.5 py-1 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[11px] uppercase whitespace-nowrap"
                >
                  COPY CODE
                </button>
              </div>
            </div>

            {/* Valorant-Style Franchise & 10-Colour Lock Dock */}
            <aside className="w-full chamfer-lg bg-[#08101E]/92 backdrop-blur-md border border-[#00D4FF]/40 p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#38BDF8]/20">
                <div>
                  <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest block leading-tight">
                    FRANCHISE LOCK
                  </span>
                  <h1 className="font-headline text-[18px] text-[#F8FAFC] uppercase leading-tight">
                    CHOOSE YOUR IDENTITY
                  </h1>
                </div>
                <span className="chamfer-sm px-2 py-0.5 bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] font-mono text-[11px]">
                  @neha_r
                </span>
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-8">
                  <label
                    htmlFor="team-name-input"
                    className="block font-mono text-[11px] text-[#CBD5E1] uppercase mb-1"
                  >
                    Franchise Name
                  </label>
                  <input
                    id="team-name-input"
                    type="text"
                    value={teamName}
                    onChange={handleNameChange}
                    disabled={isReady}
                    maxLength={24}
                    className="arena-input chamfer-sm w-full px-2.5 py-1.5 border font-body text-[14px] disabled:opacity-60"
                  />
                </div>
                <div className="col-span-4">
                  <label
                    htmlFor="team-abbr-input"
                    className="block font-mono text-[11px] text-[#CBD5E1] uppercase mb-1"
                  >
                    Abbr
                  </label>
                  <input
                    id="team-abbr-input"
                    type="text"
                    value={teamAbbr}
                    onChange={handleAbbrChange}
                    disabled={isReady}
                    maxLength={3}
                    className="arena-input chamfer-sm w-full px-2 py-1.5 border font-mono text-[14px] uppercase text-center disabled:opacity-60"
                  />
                </div>
              </div>

              {/* 10 Distinct Chamfered Colour Lock Tiles */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#CBD5E1] uppercase">Team Colour</span>
                  <span
                    className="font-mono text-[11px]"
                    style={{ color: selectedColorMeta.hex }}
                  >
                    {selectedColorMeta.name}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {ARENA_COLOR_LIST.map((colour) => {
                    const isTaken = TAKEN_COLOR_KEYS.includes(colour.key);
                    const isSelected = !isTaken && selectedColor === colour.key;

                    if (isTaken) {
                      return (
                        <button
                          key={colour.key}
                          type="button"
                          disabled
                          className="chamfer-sm locked-shutter px-2 py-1.5 bg-[#050912]/80 border border-[#38BDF8]/15 opacity-55 cursor-not-allowed flex items-center justify-between gap-1 text-left"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: colour.hex }}
                            />
                            <span className="font-body text-[11px] text-[#94A3B8] truncate">
                              {colour.name}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-[#94A3B8] shrink-0">
                            TAKEN
                          </span>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={colour.key}
                        type="button"
                        disabled={isReady}
                        onClick={() => handleSelectColor(colour.key)}
                        className={`chamfer-sm px-2 py-1.5 flex items-center gap-1.5 text-left transition-all ${
                          isSelected
                            ? 'bg-[#0D1A2E] border-2 border-[#00D4FF]'
                            : 'bg-[#050912] border border-[#38BDF8]/25 hover:border-[#00D4FF]'
                        } disabled:cursor-not-allowed`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: colour.hex }}
                        />
                        <span className="font-body text-[11px] text-[#F8FAFC] truncate">
                          {colour.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="font-body text-[11px] text-[#94A3B8] leading-tight">
                No time limit — first to lock claims the colour.
              </p>

              <button
                type="button"
                onClick={handleToggleReady}
                className={
                  isReady
                    ? 'chamfer-md w-full py-2.5 px-4 bg-[#00E676] text-[#041A14] hover:brightness-110 font-headline text-[16px] uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-all'
                    : 'chamfer-md w-full py-2.5 px-4 bg-[#00D4FF] text-[#050912] hover:brightness-110 font-headline text-[16px] uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-all'
                }
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  {isReady ? 'lock' : 'verified'}
                </span>
                <span>{isReady ? 'READY — LOCKED IN' : 'LOCK IN & READY UP'}</span>
              </button>
            </aside>
          </div>
        </div>
      </main>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 chamfer-sm px-4 py-2.5 bg-[#08101E] border border-[#00D4FF] text-[#F8FAFC] font-mono text-[12px] uppercase shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default ParticipantLobbyPage;
