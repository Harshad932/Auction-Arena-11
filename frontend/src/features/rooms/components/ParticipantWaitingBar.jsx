function ParticipantWaitingBar({ readiness }) {
  return (
    <section
      aria-label="Waiting for host status"
      className="broadcast-card p-6 h-full flex flex-col justify-between gap-5"
    >
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-full bg-[#38BDF8]/12 border border-[#38BDF8]/35 text-[#38BDF8] inline-flex items-center justify-center shrink-0 pulse-ring">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">radar</span>
        </div>
        <div className="min-w-0">
          <h2 className="font-headline text-[22px] text-[#F8FAFC] leading-tight">
            Waiting for Host to Start
          </h2>
          <p className="mt-1 text-[14px] text-[#CBD5E1]">
            The host can start the auction once every franchise locks in Ready.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[14px]">
          <span className="text-[#94A3B8]">Lobby Readiness</span>
          <span className={`font-semibold tabular-nums ${readiness.allReady ? 'text-[#4ADE80]' : 'text-[#7DD3FC]'}`}>
            {readiness.readyCount} of {readiness.totalActive} Ready
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[#1E293B] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              readiness.allReady ? 'bg-[#22C55E]' : 'bg-[#38BDF8]'
            }`}
            style={{ width: `${readiness.progressPercent}%` }}
          />
        </div>
      </div>
    </section>
  );
}

export default ParticipantWaitingBar;
