import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useDeleteRoomMutation,
  useRemoveParticipantMutation,
  useTransferHostMutation,
} from '../../rooms/roomsApi';

export default function SquadHostControlsDrawer({
  isOpen,
  onClose,
  room,
  franchises = [],
  stats = {},
  onRefetch,
  onBeginEvaluation,
  isBeginningEval = false,
  onToast,
}) {
  const navigate = useNavigate();
  const [removeParticipant, { isLoading: isRemoving }] = useRemoveParticipantMutation();
  const [transferHost, { isLoading: isTransferring }] = useTransferHostMutation();
  const [deleteRoom, { isLoading: isClosing }] = useDeleteRoomMutation();
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'remove' | 'transfer' | 'close', franchise? }
  const [modalError, setModalError] = useState('');
  const isBusy = isRemoving || isClosing || isTransferring;

  useEffect(() => {
    if (!isOpen && !confirmAction) return undefined;
    const handleKey = (e) => {
      if (e.key !== 'Escape') return;
      if (confirmAction && !isBusy) {
        setModalError('');
        setConfirmAction(null);
      } else if (isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmAction, isBusy, isOpen, onClose]);

  // Strict guard: never render anything for non-host users
  if (!room?.isHost) return null;

  const total = stats.totalTeams ?? franchises.length;
  const locked = stats.lockedTeams ?? franchises.filter((f) => f.status === 'LOCKED').length;
  const disqualified =
    stats.incompleteTeams ?? franchises.filter((f) => f.status === 'INCOMPLETE').length;
  const selecting =
    stats.selectingTeams ?? franchises.filter((f) => f.status === 'SELECTING').length;
  const progressPct = total > 0 ? Math.min(100, ((locked + disqualified) / total) * 100) : 0;

  const handleConfirm = async () => {
    if (!confirmAction) return;
    setModalError('');
    try {
      if (confirmAction.type === 'remove') {
        const target = confirmAction.franchise;
        await removeParticipant({
          roomIdentifier: room.roomCode,
          participantUserId: target.userId,
        }).unwrap();
        setConfirmAction(null);
        onRefetch?.();
        onToast?.(`Removed ${target.teamName} (@${target.username}) from the room.`);
      } else if (confirmAction.type === 'transfer') {
        const target = confirmAction.franchise;
        await transferHost({
          roomIdentifier: room.roomCode,
          targetUserId: target.userId,
        }).unwrap();
        setConfirmAction(null);
        onClose();
        onRefetch?.();
        onToast?.(`Transferred Host to ${target.teamName} (@${target.username}).`);
      } else if (confirmAction.type === 'close') {
        await deleteRoom(room.roomCode).unwrap();
        setConfirmAction(null);
        onClose();
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      if (
        confirmAction.type === 'close' &&
        (err?.status === 404 || err?.data?.error?.code === 'ROOM_NOT_FOUND')
      ) {
        navigate('/dashboard', { replace: true });
        return;
      }
      setModalError(err?.data?.message || 'Action could not be completed.');
    }
  };

  return (
    <>
      {isOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      {isOpen ? (
        <aside
          aria-label="Host controls"
          className="fixed inset-y-0 left-0 z-50 w-[min(340px,100vw)] flex flex-col gap-3 p-4 bg-gradient-to-b from-[#10253c] to-[#07131f] border-r border-amber-400/50 shadow-[20px_0_50px_rgba(0,0,0,0.7)]"
        >
          <header className="flex items-center gap-3 pb-2 border-b border-[#243952]">
            <span className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-300 font-extrabold text-[18px] flex items-center justify-center shrink-0">
              ♛
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[16px] font-extrabold uppercase text-white leading-tight">
                Host Controls
              </h2>
              <small className="text-[11px] text-slate-300 truncate block">
                {`@${room.hostUsername} • #${room.roomCode}`}
              </small>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close host controls"
              className="w-8 h-8 rounded-full bg-[#2c1119] border border-[#b6303c] text-[#ff5a63] hover:bg-[#5a1420] hover:text-white font-bold flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
          </header>

          <div className="px-3 py-2 rounded-lg bg-[#06101b] border border-[#1d344e] flex items-center justify-between text-[11px] font-bold uppercase">
            <span className="text-emerald-400">{`${locked} Locked`}</span>
            <span className="text-sky-300">{`${selecting} Selecting`}</span>
            <span className="text-amber-300">{`${disqualified} DQ`}</span>
          </div>

          <div className="h-1.5 rounded-full bg-[#1a2e46] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-0.5">
            {franchises.map((f) => {
              const badgeText =
                f.status === 'LOCKED'
                  ? 'LOCKED'
                  : f.status === 'FORFEITED'
                    ? 'AFK'
                    : f.status === 'INCOMPLETE'
                      ? 'DQ'
                      : 'SELECTING';
              const badgeColor =
                f.status === 'LOCKED'
                  ? 'text-emerald-300'
                  : f.status === 'FORFEITED'
                    ? 'text-rose-300'
                    : f.status === 'INCOMPLETE'
                      ? 'text-amber-300'
                      : 'text-sky-300';
              return (
                <div
                  key={f.id}
                  className="flex flex-col gap-1.5 p-2.5 rounded-lg border min-w-0 overflow-hidden"
                  style={{
                    borderColor: `${f.teamColour}88`,
                    borderLeftWidth: '4px',
                    backgroundColor: `color-mix(in srgb, ${f.teamColour} 14%, #0b1b2b)`,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded font-extrabold text-[11px] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: f.teamColour, color: '#04101c' }}
                    >
                      {f.abbreviation}
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div
                        className="text-[12.5px] font-extrabold text-white truncate uppercase"
                        title={f.teamName}
                      >
                        {f.teamName}
                      </div>
                      <div
                        className="text-[10.5px] text-slate-300 truncate"
                        title={`@${f.username}`}
                      >
                        {`@${f.username}${f.isHost ? ' • You' : ''}`}
                      </div>
                    </div>
                    <span className={`text-[9.5px] font-extrabold uppercase shrink-0 ${badgeColor}`}>
                      {badgeText}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-white/10">
                    {f.isHost ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[9.5px] font-extrabold uppercase tracking-wide">
                        ♛ Current Host
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          title={`Transfer host controls to ${f.teamName}`}
                          aria-label={`Transfer host to ${f.teamName}`}
                          onClick={() => {
                            setModalError('');
                            setConfirmAction({ type: 'transfer', franchise: f });
                          }}
                          className="h-6 px-2.5 rounded-md border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-[#08101e] flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide cursor-pointer shrink-0 transition-colors disabled:opacity-45"
                        >
                          ♛ Make Host
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          title={`Remove ${f.teamName}`}
                          aria-label={`Remove ${f.teamName}`}
                          onClick={() => {
                            setModalError('');
                            setConfirmAction({ type: 'remove', franchise: f });
                          }}
                          className="w-6 h-6 rounded-md border border-rose-500/40 bg-rose-950/60 text-rose-300 hover:bg-rose-600 hover:text-white flex items-center justify-center text-[11px] font-bold cursor-pointer shrink-0 transition-colors disabled:opacity-45"
                        >
                          ✕
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#243952] flex flex-col gap-2">
            {onBeginEvaluation ? (
              <button
                type="button"
                disabled={!stats.canBeginEvaluation || isBeginningEval || isClosing}
                onClick={() => {
                  onClose();
                  onBeginEvaluation();
                }}
                className="fin-eval-btn w-full py-2 text-[11.5px] font-extrabold uppercase tracking-wider cursor-pointer"
              >
                {isBeginningEval ? 'Evaluating...' : 'Begin AI Evaluation →'}
              </button>
            ) : null}
            <button
              type="button"
              disabled={isClosing || isRemoving}
              onClick={() => {
                setModalError('');
                setConfirmAction({ type: 'close' });
              }}
              className="w-full py-2 rounded-lg border border-rose-500/60 bg-rose-950/50 hover:bg-rose-600 text-rose-300 hover:text-white text-[11.5px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
            >
              ⏻ Close Room
            </button>
          </div>
        </aside>
      ) : null}

      {confirmAction ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#101827] border border-[#2a3a52] p-5 space-y-4 shadow-2xl">
            <h3 className="text-[15px] font-bold text-white uppercase">
              {confirmAction.type === 'close'
                ? 'Close Room Permanently?'
                : confirmAction.type === 'transfer'
                  ? `Transfer Host to ${confirmAction.franchise.teamName}?`
                  : `Remove ${confirmAction.franchise.teamName}?`}
            </h3>
            <p className="text-[13px] text-slate-300 leading-relaxed">
              {confirmAction.type === 'close'
                ? 'This will remove all participants and permanently delete this room and its auction data.'
                : confirmAction.type === 'transfer'
                  ? `Make @${confirmAction.franchise.username} the new room host? You will stay in the room as a normal owner.`
                  : `Remove @${confirmAction.franchise.username} from this room? They will be returned to the dashboard.`}
            </p>
            {modalError ? (
              <p className="text-[12px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded px-3 py-2">
                {modalError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setModalError('');
                  setConfirmAction(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-[#334155] bg-[#152031] text-slate-200 text-[12px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleConfirm}
                className={`px-4 py-2 rounded-lg text-[12px] font-bold uppercase cursor-pointer ${
                  confirmAction.type === 'transfer'
                    ? 'bg-amber-500 hover:bg-amber-400 text-[#08101e]'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                {isBusy
                  ? 'Working...'
                  : confirmAction.type === 'close'
                    ? 'Close Room'
                    : confirmAction.type === 'transfer'
                      ? 'Make Host'
                      : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
