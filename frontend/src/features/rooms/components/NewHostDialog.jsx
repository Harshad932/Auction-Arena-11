import { useEffect } from 'react';

export default function NewHostDialog({ open, roomName, roomCode, reason, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const reasonText =
    reason === 'MANUAL'
      ? 'The previous host manually transferred ownership to you.'
      : reason === 'HOST_DISCONNECTED'
        ? 'The previous host disconnected for more than 90 seconds, so ownership automatically transferred to you.'
        : reason === 'MAJORITY_VOTE'
          ? 'The room voted to transfer host controls to you.'
          : 'The previous host left the room, so ownership automatically transferred to you.';

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="new-host-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-[#0d1524] border border-amber-400/60 p-6 text-center space-y-4 shadow-2xl">
        <div className="mx-auto w-14 h-14 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 flex items-center justify-center text-[28px] font-extrabold shadow-lg">
          ★
        </div>
        <div className="space-y-1.5">
          <h2
            id="new-host-dialog-title"
            className="text-[20px] font-extrabold uppercase tracking-wide text-white"
          >
            You Are Now the Host!
          </h2>
          <p className="text-[13.5px] text-slate-300 leading-relaxed">
            {reasonText}
          </p>
          <p className="text-[12px] text-amber-200/90 pt-1">
            {roomName ? `${roomName} · ` : ''}
            {roomCode ? `#${roomCode}` : ''}
            {' — '}
            You now have access to <strong>Host Controls</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-amber-400 hover:brightness-110 text-[#1c1300] text-[13px] font-extrabold uppercase tracking-wider cursor-pointer transition-all"
        >
          Got It
        </button>
      </div>
    </div>
  );
}
