function HostJoinRequestsPanel({
  requests = [],
  apiUnavailable = false,
  onAccept,
  onReject,
}) {
  return (
    <aside
      aria-label="Pending join requests"
      className="broadcast-card p-5 sm:p-6 flex flex-col gap-4 h-fit lg:sticky lg:top-[88px]"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-400/15">
        <div>
          <h2 className="font-headline text-[20px] text-[#F8FAFC] leading-snug">
            Join Requests
          </h2>
          <p className="text-[13px] text-[#94A3B8]">
            Approve or decline entry
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold border shrink-0 ${
            requests.length > 0
              ? 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#7DD3FC]'
              : 'bg-slate-800/80 border-slate-600/50 text-[#94A3B8]'
          }`}
        >
          {requests.length > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] pulse-dot" aria-hidden="true" />
          )}
          <span className="tabular-nums">{requests.length} Pending</span>
        </span>
      </div>

      {requests.length === 0 ? (
        <div className="broadcast-card-inner p-6 text-center space-y-1.5">
          <span className="material-symbols-outlined text-[32px] text-slate-500" aria-hidden="true">
            inbox
          </span>
          <p className="text-[15px] font-medium text-[#F8FAFC]">No pending requests</p>
          <p className="text-[13px] text-[#94A3B8]">
            Share the room code or invite link to invite friends.
          </p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Pending participant requests">
          {requests.map((request) => (
            <li key={request.id} className="broadcast-card-inner p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#F8FAFC] truncate">
                    {request.fullName}
                  </p>
                  <p className="text-[13px] text-[#7DD3FC] truncate">
                    @{request.username}
                  </p>
                </div>
                <span className="text-[12px] text-[#94A3B8] shrink-0">
                  {request.requestedLabel}
                </span>
              </div>

              <p className="inline-flex items-center gap-1.5 text-[12px] text-[#94A3B8]">
                <span className="material-symbols-outlined text-[15px] text-slate-400" aria-hidden="true">
                  {request.via === 'Invite Link' ? 'link' : 'key'}
                </span>
                Via {request.via}
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAccept?.(request)}
                  aria-disabled={apiUnavailable}
                  className="py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-[13px] font-semibold inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22C55E]"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    check
                  </span>
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => onReject?.(request)}
                  aria-disabled={apiUnavailable}
                  className="py-2 px-3 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/35 hover:bg-[#EF4444]/20 text-[#FCA5A5] text-[13px] font-semibold inline-flex items-center justify-center gap-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    close
                  </span>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {apiUnavailable && (
        <p className="text-[12px] text-[#94A3B8] pt-1">
          Approval actions will activate once the rooms backend API is connected.
        </p>
      )}
    </aside>
  );
}

export default HostJoinRequestsPanel;
