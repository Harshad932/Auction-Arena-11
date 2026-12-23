import { getStartGateReason } from '../roomConstants';

function HostLaunchBar({
  readiness,
  apiUnavailable = false,
  onStartAuction,
}) {
  const gateReason = getStartGateReason(readiness);
  const canClickStart = readiness.canStart && !apiUnavailable;

  return (
    <section
      aria-label="Start auction control"
      className="broadcast-card p-6 h-full flex flex-col justify-between gap-5"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-[20px] text-[#F8FAFC] leading-snug">
            Start Auction
          </h2>
          <span
            className={`text-[14px] font-semibold tabular-nums ${
              readiness.canStart ? 'text-[#4ADE80]' : 'text-[#7DD3FC]'
            }`}
          >
            {readiness.readyCount} of {readiness.totalActive} Ready
          </span>
        </div>

        {/* Crisp Blue -> Emerald Progress Bar */}
        <div className="space-y-2">
          <div className="h-2.5 rounded-full bg-[#1E293B] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                readiness.canStart ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'
              }`}
              style={{ width: `${readiness.progressPercent}%` }}
            />
          </div>
          <p className="text-[14px] text-[#CBD5E1]">{gateReason}</p>
        </div>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onStartAuction}
          disabled={!readiness.canStart && !apiUnavailable}
          aria-disabled={!canClickStart}
          className={`w-full py-3 px-5 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
            readiness.canStart
              ? 'bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] focus-visible:outline-[#22C55E]'
              : 'bg-[#1E293B] border border-slate-600/60 text-[#94A3B8] cursor-not-allowed focus-visible:outline-[#38BDF8]'
          }`}
        >
          <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
            {readiness.canStart ? 'rocket_launch' : 'lock'}
          </span>
          <span>{readiness.canStart ? 'Start Auction' : 'Start Auction (Waiting)'}</span>
        </button>

        {apiUnavailable && (
          <p className="text-[12px] text-[#94A3B8] text-center">
            Requires backend room &amp; auction APIs (not connected yet).
          </p>
        )}
      </div>
    </section>
  );
}

export default HostLaunchBar;
