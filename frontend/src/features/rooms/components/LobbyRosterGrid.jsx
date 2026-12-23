import {
  AUCTION_RULES,
  getFranchiseCardStyle,
  getInitials,
  getTeamColourMeta,
  hexToRgba,
} from '../roomConstants';

function FranchiseSlotCard({
  participant,
  isCurrentUser,
  showRemoveControl,
  onRequestRemove,
}) {
  const franchise = participant.franchise;
  const colourHex = franchise?.teamColour || null;
  const colourMeta = getTeamColourMeta(colourHex);
  const colourLabel = franchise?.colourName || colourMeta?.name || null;
  const isReady = Boolean(franchise && participant.isReady);
  const isOnline = participant.connectionStatus !== 'DISCONNECTED';

  return (
    <article
      style={colourHex ? getFranchiseCardStyle(colourHex) : undefined}
      className={`broadcast-hover rounded-[14px] border p-4 sm:p-5 flex flex-col justify-between gap-4 min-h-[132px] ${
        colourHex ? '' : 'bg-[#121B2E] border-slate-400/20'
      } ${isCurrentUser ? 'ring-1 ring-[#38BDF8]/55' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Team Crest / Initials */}
          <div
            className="w-12 h-12 rounded-xl border inline-flex items-center justify-center shrink-0 font-headline text-[19px] tracking-wide"
            style={
              colourHex
                ? {
                    backgroundColor: hexToRgba(colourHex, 0.2),
                    borderColor: hexToRgba(colourHex, 0.65),
                    color: '#F8FAFC',
                  }
                : {
                    backgroundColor: '#1E293B',
                    borderColor: 'rgba(148, 163, 184, 0.35)',
                    color: '#CBD5E1',
                  }
            }
          >
            {franchise ? franchise.abbreviation : getInitials(participant.fullName, '--')}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[16px] font-semibold text-[#F8FAFC] truncate leading-snug">
                {franchise ? franchise.teamName : 'Setting up franchise'}
              </h3>
              {participant.isHost && (
                <span className="px-2 py-0.5 rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/35 text-[#7DD3FC] text-[11px] font-semibold tracking-wide">
                  HOST
                </span>
              )}
              {isCurrentUser && (
                <span className="px-2 py-0.5 rounded-md bg-slate-700/80 border border-slate-500/50 text-[#F8FAFC] text-[11px] font-semibold tracking-wide">
                  YOU
                </span>
              )}
            </div>

            <p className="mt-1 inline-flex items-center gap-1.5 text-[14px] text-[#CBD5E1] truncate">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-[#22C55E]' : 'bg-slate-500'}`}
                title={isOnline ? 'Connected' : 'Disconnected'}
                aria-label={isOnline ? 'Connected' : 'Disconnected'}
              />
              <span className="truncate">@{participant.username}</span>
            </p>
          </div>
        </div>

        {/* Crisp Emerald / Neutral Status Badge */}
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold border shrink-0 ${
            isReady
              ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#4ADE80]'
              : 'bg-slate-800/90 border-slate-600/50 text-[#CBD5E1]'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            {isReady ? 'check_circle' : 'schedule'}
          </span>
          {isReady ? 'Ready' : 'Not Ready'}
        </span>
      </div>

      {/* Bottom Metadata Row */}
      <div className="pt-3 border-t border-slate-400/15 flex items-center justify-between gap-2">
        {franchise ? (
          <span className="inline-flex items-center gap-2 text-[13px] text-[#CBD5E1] min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
              style={{ backgroundColor: colourHex }}
              aria-hidden="true"
            />
            <span className="truncate">{colourLabel || colourHex}</span>
          </span>
        ) : (
          <span className="text-[13px] text-[#94A3B8]">
            Choosing name &amp; colour • No time limit
          </span>
        )}

        {showRemoveControl && (
          <button
            type="button"
            onClick={() => onRequestRemove(participant)}
            aria-label={`Remove ${participant.username} from room`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 text-[#FCA5A5] hover:bg-[#EF4444]/20 hover:border-[#EF4444]/55 text-[12px] font-medium transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              person_remove
            </span>
            Remove
          </button>
        )}
      </div>
    </article>
  );
}

function LobbyRosterGrid({
  participants,
  maxParticipants = AUCTION_RULES.capacityMax,
  currentUserId,
  isHost = false,
  onRequestRemove,
}) {
  const activeParticipants = participants
    .filter((p) => p.membershipStatus !== 'REMOVED' && p.membershipStatus !== 'LEFT')
    .sort((a, b) => (a.joinOrder ?? 99) - (b.joinOrder ?? 99));

  const openSlotCount = Math.max(0, maxParticipants - activeParticipants.length);

  return (
    <section aria-label="Franchise roster" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-headline text-[24px] text-[#F8FAFC] leading-tight">
            Players in Lobby
          </h2>
          <p className="mt-0.5 text-[14px] text-[#94A3B8]">
            {activeParticipants.length} of {maxParticipants} franchises joined • Each card highlights its team colour
          </p>
        </div>
      </div>

      {/* Active Players */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeParticipants.map((participant) => (
          <FranchiseSlotCard
            key={participant.userId}
            participant={participant}
            isCurrentUser={participant.userId === currentUserId}
            showRemoveControl={isHost && !participant.isHost && Boolean(onRequestRemove)}
            onRequestRemove={onRequestRemove}
          />
        ))}
      </div>

      {/* Quiet Compact Open Slots */}
      {openSlotCount > 0 && (
        <div className="pt-2 space-y-2.5">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Open Slots ({openSlotCount} available)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Array.from({ length: openSlotCount }).map((_, idx) => {
              const slotNumber = activeParticipants.length + idx + 1;
              return (
                <div
                  key={`open-slot-${slotNumber}`}
                  className="rounded-[10px] border border-dashed border-slate-600/50 bg-[#0E1628]/70 px-3.5 py-2.5 flex items-center gap-2.5 text-[#94A3B8]"
                >
                  <span className="font-mono text-[12px] text-slate-500 tabular-nums">
                    #{String(slotNumber).padStart(2, '0')}
                  </span>
                  <span className="text-[13px] truncate">Open seat</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default LobbyRosterGrid;
