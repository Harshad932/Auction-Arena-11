import { useEffect, useRef, useState } from 'react';

function LobbyInviteCard({ roomCode, inviteLink, hostUsername, compact = false }) {
  const [copiedField, setCopiedField] = useState(null);
  const timeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleCopy = async (value, field) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setCopiedField('error');
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopiedField(null), 2500);
    }
  };

  return (
    <section
      aria-label="Room invitation details"
      className={`broadcast-card ${compact ? 'p-5' : 'p-6'} h-full flex flex-col justify-between gap-5`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-headline text-[20px] text-[#F8FAFC] leading-snug">
            Invite Friends
          </h2>
          <p className="mt-0.5 text-[14px] text-[#94A3B8]">
            Share this code or link to bring players into your private room.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-600/45 text-[12px] font-medium text-[#CBD5E1] shrink-0">
          <span className="material-symbols-outlined text-[14px] text-[#94A3B8]" aria-hidden="true">
            lock
          </span>
          Approval required
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        {/* Room Code */}
        <div className="sm:col-span-5 broadcast-card-inner p-3.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[#94A3B8]">Room Code</p>
            <p className="font-mono text-[22px] font-bold text-[#38BDF8] tracking-wider tabular-nums leading-tight mt-0.5">
              #{roomCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(`#${roomCode}`, 'code')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#7DD3FC] hover:bg-[#38BDF8]/25 hover:text-[#F8FAFC] text-[13px] font-semibold transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {copiedField === 'code' ? 'check' : 'content_copy'}
            </span>
            <span>{copiedField === 'code' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Invite Link */}
        <div className="sm:col-span-7 broadcast-card-inner p-3.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-[#94A3B8]">Invite Link</p>
            <p className="font-mono text-[13px] text-[#E2E8F0] truncate mt-1.5">
              {inviteLink}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(inviteLink, 'link')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E293B] border border-slate-600/60 text-[#E2E8F0] hover:border-[#38BDF8]/50 hover:text-[#7DD3FC] text-[13px] font-semibold transition-colors shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {copiedField === 'link' ? 'check' : 'link'}
            </span>
            <span>{copiedField === 'link' ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
      </div>

      <p className="text-[13px] text-[#94A3B8] flex items-center justify-between gap-2">
        <span>
          {hostUsername
            ? `Every join request goes to @${hostUsername} for approval first.`
            : 'Every join request goes to the host for approval first.'}
        </span>
        {copiedField === 'error' && (
          <span className="text-[#FCA5A5] text-[12px]">Copy blocked — select manually.</span>
        )}
      </p>
    </section>
  );
}

export default LobbyInviteCard;
