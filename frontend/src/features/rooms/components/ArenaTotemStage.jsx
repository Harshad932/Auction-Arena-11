import { useEffect, useRef } from 'react';
import { ARENA_COLORS } from '../arenaLobbyData';

const DEFAULT_PENDING_COLOR = {
  hex: '#00D4FF',
  name: 'Setting up colour',
  crestText: '#CBD5E1',
  crestBg: 'linear-gradient(135deg,#162136,#0E1628)',
};

function ArenaTotemStage({
  slots,
  activeIndex,
  onSelectIndex,
  onPrev,
  onNext,
  showRemoveOnCenter = false,
  onRequestRemove,
  compact = false,
  ariaLabel = '3D Franchise Arena Carousel',
}) {
  const stageRef = useRef(null);
  const worldRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const world = worldRef.current;
    if (!stage || !world) return undefined;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const handleMove = (event) => {
      const rect = stage.getBoundingClientRect();
      const rx = ((event.clientY - rect.top) / rect.height - 0.5) * -5;
      const ry = ((event.clientX - rect.left) / rect.width - 0.5) * 7;
      world.style.setProperty('--cam-rx', `${rx.toFixed(2)}deg`);
      world.style.setProperty('--cam-ry', `${ry.toFixed(2)}deg`);
    };

    const handleLeave = () => {
      world.style.setProperty('--cam-rx', '0deg');
      world.style.setProperty('--cam-ry', '0deg');
    };

    stage.addEventListener('mousemove', handleMove);
    stage.addEventListener('mouseleave', handleLeave);
    return () => {
      stage.removeEventListener('mousemove', handleMove);
      stage.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  const total = slots.length;

  return (
    <section
      ref={stageRef}
      className="arena-stage-3d relative flex-1 min-h-[300px] w-full flex items-center justify-center"
      aria-label={ariaLabel}
    >
      <div
        ref={worldRef}
        className="parallax-world relative w-full h-full flex items-center justify-center"
      >
        <div className="floor-grid-3d" />
        <div className="podium-ring-outer" />
        <div className="podium-ring-inner" />

        <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
          {slots.map((slot, idx) => {
            let offset = idx - activeIndex;
            if (compact && total > 1) {
              if (offset > Math.floor(total / 2)) offset -= total;
              if (offset < -Math.floor(total / 2)) offset += total;
            }
            const abs = Math.abs(offset);
            if (!compact && abs > 3) return null;

            const tx = compact
              ? abs === 2
                ? offset * 172
                : offset * 212
              : offset * 238;
            const tz = abs === 0 ? 80 : -110 - (abs - 1) * 95;
            const ry = compact ? offset * -18 : offset * -16;
            const scale = abs === 0 ? 1.04 : Math.max(0.76, 1 - abs * 0.12);
            const opacity = abs === 0 ? 1 : abs === 1 ? 0.92 : 0.85;

            const colour = slot.color && ARENA_COLORS[slot.color]
              ? ARENA_COLORS[slot.color]
              : DEFAULT_PENDING_COLOR;
            const readyRim = slot.ready ? '#00E676' : '#00D4FF';
            const readyBg = slot.ready ? '#062417' : '#071A2E';
            const isHighlightedRole = slot.role === 'HOST' || slot.role === 'YOU';

            return (
              <div
                key={slot.userId || `${slot.owner}-${slot.id}`}
                role="button"
                tabIndex={0}
                onClick={() => onSelectIndex(idx)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectIndex(idx);
                  }
                }}
                aria-label={`${slot.team} (${slot.owner})`}
                className={`totem-slot select-none${abs === 0 ? ' is-center' : ''}`}
                style={{
                  transform: `translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) scale(${scale})`,
                  zIndex: abs === 0 ? 40 : 20 - abs,
                  opacity,
                }}
              >
                <div
                  className="totem-spotlight"
                  style={{ background: `linear-gradient(180deg, ${colour.hex} 0%, transparent 100%)` }}
                />
                <div
                  className="totem-body chamfer-lg holo-scan p-3.5 flex flex-col justify-between overflow-hidden"
                  style={{
                    backgroundColor: '#091224',
                    borderColor: `${colour.hex}88`,
                    borderTop: `3px solid ${colour.hex}`,
                    backgroundImage: `radial-gradient(120% 70% at 50% 0%, ${colour.hex}22 0%, transparent 65%)`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] text-[#CBD5E1]">
                      #{String(slot.id).padStart(2, '0')}
                    </span>
                    <span
                      className={`chamfer-sm px-2 py-0.5 font-mono text-[11px] ${
                        isHighlightedRole
                          ? 'bg-[#071A2E] text-[#00D4FF] border border-[#00D4FF]/60'
                          : 'bg-[#111C33] text-[#E2E8F0]'
                      }`}
                    >
                      {slot.role}
                    </span>
                  </div>

                  <div className="flex flex-col items-center text-center gap-2 my-auto">
                    <div
                      className="totem-crest-pop w-14 h-14 sm:w-16 sm:h-16 chamfer-md font-headline text-[24px] sm:text-[28px] inline-flex items-center justify-center shadow-2xl"
                      style={{
                        background: colour.crestBg,
                        color: colour.crestText,
                        boxShadow: `0 0 24px ${colour.hex}55`,
                      }}
                    >
                      {slot.abbr}
                    </div>
                    <div className="min-w-0 w-full px-1">
                      <h3 className="font-headline text-[17px] text-[#F8FAFC] leading-tight truncate">
                        {slot.team}
                      </h3>
                      <p className="font-mono text-[12px] text-[#CBD5E1] mt-0.5 truncate">
                        {slot.owner}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-body text-[12px] text-[#CBD5E1]">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: colour.hex }}
                      />
                      {colour.name}
                    </span>
                  </div>

                  <div>
                    <div
                      className="chamfer-sm py-1.5 px-3 text-center font-mono text-[11px] uppercase font-bold"
                      style={{
                        backgroundColor: readyBg,
                        border: `1px solid ${readyRim}88`,
                        color: readyRim,
                      }}
                    >
                      {slot.ready ? 'READY · ₹120 Cr' : 'SETTING UP'}
                    </div>

                    {showRemoveOnCenter && abs === 0 && slot.role !== 'HOST' && onRequestRemove && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onRequestRemove(idx);
                        }}
                        style={{ transform: 'translateZ(40px)', position: 'relative', zIndex: 30 }}
                        className="chamfer-sm mt-1.5 w-full py-1.5 bg-[#2A0B14] border border-[#FF3B5C]/80 text-[#FF6B81] hover:bg-[#FF3B5C] hover:text-white font-mono text-[11px] uppercase transition-colors cursor-pointer"
                      >
                        REMOVE
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Left / Right Carousel Rotation Controls */}
      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous franchise slot"
        className={`chamfer-sm absolute ${
          compact ? 'left-1 sm:left-2 w-10 h-10' : 'left-2 md:left-6 w-11 h-11'
        } top-1/2 -translate-y-1/2 z-40 bg-[#08101E]/90 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors inline-flex items-center justify-center shadow-xl`}
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          chevron_left
        </span>
      </button>

      <button
        type="button"
        onClick={onNext}
        aria-label="Next franchise slot"
        className={`chamfer-sm absolute ${
          compact ? 'right-1 sm:right-2 w-10 h-10' : 'right-2 md:right-6 w-11 h-11'
        } top-1/2 -translate-y-1/2 z-40 bg-[#08101E]/90 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors inline-flex items-center justify-center shadow-xl`}
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          chevron_right
        </span>
      </button>
    </section>
  );
}

export default ArenaTotemStage;
