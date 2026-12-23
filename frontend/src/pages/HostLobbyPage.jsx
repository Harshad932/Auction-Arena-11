import { useEffect, useRef, useState } from 'react';
import {
  INITIAL_HOST_SLOTS,
  INITIAL_JOIN_REQUESTS,
} from '../features/rooms/arenaLobbyData';
import {
  ArenaBackdrop,
  ArenaHudHeader,
} from '../features/rooms/components/ArenaHudHeader';
import ArenaTotemStage from '../features/rooms/components/ArenaTotemStage';

const ROOM_CODE = '#AX-718';

function HostLobbyPage() {
  const [slots, setSlots] = useState(INITIAL_HOST_SLOTS);
  const [requests, setRequests] = useState(INITIAL_JOIN_REQUESTS);
  const [activeIndex, setActiveIndex] = useState(1);
  const [simulated, setSimulated] = useState(false);
  const [removeTargetIdx, setRemoveTargetIdx] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const totalCount = slots.length;
  const readyCount = slots.filter((slot) => slot.ready).length;
  const unreadyOwners = slots.filter((slot) => !slot.ready).map((slot) => slot.owner);
  const canStart = totalCount >= 2 && readyCount === totalCount;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Host Arena Lobby';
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
      if (removeTargetIdx !== null && event.key === 'Escape') {
        setRemoveTargetIdx(null);
        return;
      }
      if (slots.length === 0) return;
      if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length);
      } else if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slots.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [removeTargetIdx, slots.length]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  const handleCopyCode = () => {
    try {
      navigator.clipboard?.writeText(ROOM_CODE);
    } catch {
      // Clipboard may be blocked in non-secure contexts.
    }
    showToast(`COPIED TO CLIPBOARD · ${ROOM_CODE}`);
  };

  const handleSimulateReady = () => {
    const nextSimulated = !simulated;
    setSimulated(nextSimulated);
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.owner !== '@neha_r') return slot;
        return nextSimulated
          ? { ...slot, team: 'Royal Strikers', abbr: 'RS', color: 'emerald', ready: true }
          : { ...slot, team: 'Setting up...', abbr: '?', color: null, ready: false };
      })
    );
  };

  const handleRequestAction = (request, action) => {
    if (action === 'accept') {
      if (slots.length < 10) {
        const nextSlotId = slots.length + 1;
        setSlots((prev) => [
          ...prev,
          {
            id: nextSlotId,
            occupied: true,
            owner: request.user,
            team: 'Setting up...',
            abbr: request.abbr,
            color: request.color,
            role: 'PLAYER',
            ready: false,
          },
        ]);
        setActiveIndex(slots.length);
        showToast(`ADMITTED ${request.user} TO SLOT #${nextSlotId}`);
      } else {
        showToast('ARENA FULL (10/10 FRANCHISES)');
      }
    } else {
      showToast(`DECLINED ${request.user}`);
    }
    setRequests((prev) => prev.filter((item) => item.id !== request.id));
  };

  const handleConfirmRemove = () => {
    if (removeTargetIdx === null || !slots[removeTargetIdx]) {
      setRemoveTargetIdx(null);
      return;
    }
    const targetOwner = slots[removeTargetIdx].owner;
    const nextSlots = slots
      .filter((_, idx) => idx !== removeTargetIdx)
      .map((slot, idx) => ({ ...slot, id: idx + 1 }));
    setSlots(nextSlots);
    setActiveIndex((prev) => (prev >= nextSlots.length ? Math.max(0, nextSlots.length - 1) : prev));
    setRemoveTargetIdx(null);
    showToast(`REMOVED ${targetOwner} FROM ARENA`);
  };

  const removeTarget = removeTargetIdx !== null ? slots[removeTargetIdx] : null;

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col relative overflow-x-clip bg-[#050912] text-[#F8FAFC] font-body">
      <ArenaBackdrop
        imageSrc="/images/arena_coliseum_stage.jpg"
        imageAlt="Futuristic obsidian cricket auction coliseum stage with volumetric cyan beams"
        scrimClass="coliseum-scrim"
        sparkStep={37}
      />

      <ArenaHudHeader
        roomName="CHAMPIONS NIGHT"
        hostUsername="@harshad"
        slots={slots}
        readyCount={readyCount}
        totalCount={totalCount}
        isHost
        onCloseRoom={() => showToast(`ROOM ${ROOM_CODE} CLOSED BY HOST`)}
      />

      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 gap-3">
        {/* Centerpiece: 3D Vertical Franchise Totem Carousel */}
        <ArenaTotemStage
          slots={slots}
          activeIndex={activeIndex}
          onSelectIndex={setActiveIndex}
          onPrev={() => setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length)}
          onNext={() => setActiveIndex((prev) => (prev + 1) % slots.length)}
          showRemoveOnCenter
          onRequestRemove={setRemoveTargetIdx}
          ariaLabel="3D Franchise Arena Carousel"
        />

        {/* Bottom 3-Column Command Row: Party Keycard (Code Only) | Start Auction | Incoming Requests */}
        <section
          className="relative z-30 shrink-0 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr_1fr] gap-3.5 items-stretch"
          aria-label="Host Command Dock"
        >
          {/* Left: Party Keycard (Room Code Only — No Invite Link) */}
          <div className="chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/35 p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest">
                PARTY KEYCARD
              </span>
              <span className="chamfer-sm inline-flex items-center gap-1 px-2 py-0.5 bg-[#111C33] border border-[#38BDF8]/30 text-[#CBD5E1] font-mono text-[11px]">
                <span className="material-symbols-outlined text-[13px] text-[#00D4FF]" aria-hidden="true">
                  lock
                </span>
                Host Approval
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#050912]/90 border border-[#00D4FF]/25 px-3.5 py-3 chamfer-sm my-auto">
              <div>
                <span className="font-mono text-[11px] text-[#94A3B8] block">ARENA CODE</span>
                <span className="font-mono text-[26px] font-bold text-[#00D4FF] code-glow tabular-nums leading-none">
                  {ROOM_CODE}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="chamfer-sm px-3 py-2 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[12px] uppercase inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  content_copy
                </span>
                COPY
              </button>
            </div>
          </div>

          {/* Center: Start Auction Dock */}
          <div className="chamfer-lg bg-[#08101E]/92 backdrop-blur-md border border-[#00D4FF]/45 px-4 sm:px-5 py-3.5 sm:py-4 shadow-2xl flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#CBD5E1] uppercase tracking-wider truncate">
                {canStart
                  ? `${readyCount}/${totalCount} LOCKED IN • ALL CHALLENGERS READY`
                  : `${readyCount}/${totalCount} LOCKED IN • WAITING FOR ${unreadyOwners.join(', ') || 'PLAYERS'}`}
              </span>
              <button
                type="button"
                onClick={handleSimulateReady}
                className="font-mono text-[11px] text-[#00D4FF] hover:underline shrink-0"
              >
                {simulated ? 'Reset @neha_r' : 'Simulate All Ready'}
              </button>
            </div>

            <div
              className="grid gap-2 my-auto"
              style={{ gridTemplateColumns: `repeat(${Math.max(totalCount, 1)}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: totalCount }, (_, i) => (
                <div
                  key={i}
                  className={
                    i < readyCount
                      ? 'h-2 bg-[#00E676] chamfer-sm'
                      : 'h-2 bg-[#1E293B] border border-[#00D4FF]/40 chamfer-sm'
                  }
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                if (canStart) showToast(`LAUNCHING LIVE AUCTION STAGE ${ROOM_CODE}`);
              }}
              className={
                canStart
                  ? 'chamfer-md w-full py-3 px-6 btn-start-ready cursor-pointer font-headline text-[19px] uppercase tracking-widest inline-flex items-center justify-center gap-2.5 transition-all'
                  : 'chamfer-md w-full py-3 px-6 bg-[#141E33] border border-[#38BDF8]/25 text-[#94A3B8] cursor-not-allowed font-headline text-[19px] uppercase tracking-widest inline-flex items-center justify-center gap-2.5 transition-all'
              }
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {canStart ? 'gavel' : 'lock'}
              </span>
              <span>START AUCTION</span>
            </button>
          </div>

          {/* Right: Incoming Requests (Code Only) */}
          <aside className="chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/35 p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#38BDF8]/20">
              <span className="font-headline text-[15px] text-[#F8FAFC] uppercase tracking-wider">
                INCOMING REQUESTS
              </span>
              <span className="chamfer-sm px-2 py-0.5 bg-[#00D4FF]/15 border border-[#00D4FF]/45 text-[#00D4FF] font-mono text-[11px] tabular-nums">
                {requests.length} INCOMING
              </span>
            </div>

            {requests.length === 0 ? (
              <div className="py-5 text-center font-mono text-[12px] text-[#94A3B8]">
                NO PENDING REQUESTS
              </div>
            ) : (
              <div className="space-y-1.5">
                {requests.map((request) => (
                  <div
                    key={request.id}
                    className="relative overflow-hidden bg-[#0B1528] border border-[#00D4FF]/30 chamfer-md px-3 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="sonar-bar absolute left-0 top-0 bottom-0 w-1 bg-[#00D4FF]" />
                    <div className="flex items-center gap-2 min-w-0 pl-1.5">
                      <div className="w-7 h-7 hex-badge bg-[#162642] text-[#00D4FF] font-headline text-[12px] inline-flex items-center justify-center shrink-0">
                        {request.abbr}
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[12px] text-[#F8FAFC] truncate leading-tight">
                          {request.user}
                        </p>
                        <p className="font-body text-[11px] text-[#CBD5E1] truncate leading-tight">
                          Via Code
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRequestAction(request, 'accept')}
                        className="chamfer-sm py-1 px-2.5 bg-[#00E676] text-[#041A14] hover:brightness-110 font-mono text-[11px] uppercase font-bold transition-all"
                      >
                        ACCEPT
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestAction(request, 'reject')}
                        className="chamfer-sm py-1 px-2.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/60 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white font-mono text-[11px] uppercase transition-all"
                      >
                        REJECT
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </section>
      </main>

      {/* Remove Confirmation Modal */}
      {removeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setRemoveTargetIdx(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm chamfer-lg bg-[#08101E] border border-[#FF3B5C]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#FF3B5C]" aria-hidden="true">
                person_remove
              </span>
              <h2 id="remove-modal-title" className="font-headline text-[20px] text-[#F8FAFC] uppercase">
                REMOVE FRANCHISE?
              </h2>
            </div>
            <p className="font-body text-[15px] text-[#CBD5E1]">
              Remove {removeTarget.team} ({removeTarget.owner}) from the arena?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRemoveTargetIdx(null)}
                className="chamfer-sm px-4 py-2 bg-[#141E33] border border-[#38BDF8]/30 text-[#F8FAFC] font-mono text-[12px] uppercase"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="chamfer-sm px-4 py-2 bg-[#FF3B5C] text-white font-mono text-[12px] uppercase hover:brightness-110"
              >
                REMOVE
              </button>
            </div>
          </div>
        </div>
      )}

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

export default HostLobbyPage;
