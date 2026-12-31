import { useState } from 'react';
import {
  useForceCloseAdminRoomMutation,
  useGetAdminRoomsQuery,
  useKickAdminParticipantMutation,
  useRecoverAdminRoomTimerMutation,
} from '../../features/admin/adminApi';

export default function AdminRoomsPage() {
  const { data: rooms = [], isLoading, isFetching, refetch } = useGetAdminRoomsQuery(undefined, {
    pollingInterval: 10000,
  });
  const [forceClose, { isLoading: isClosing }] = useForceCloseAdminRoomMutation();
  const [kickParticipant, { isLoading: isKicking }] = useKickAdminParticipantMutation();
  const [recoverTimer, { isLoading: isRecovering }] = useRecoverAdminRoomTimerMutation();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleForceClose = async (room) => {
    const ok = window.confirm(
      `Force-close room #${room.roomCode} (${room.roomName})? All participants will be removed and cleanup starts in 30 minutes.`
    );
    if (!ok) return;
    setMessage('');
    setError('');
    try {
      const res = await forceClose(room.id).unwrap();
      setMessage(res.message);
    } catch (err) {
      setError(err?.data?.message || 'Failed to force-close room.');
    }
  };

  const handleKick = async (room, participant) => {
    const ok = window.confirm(
      `Kick @${participant.username} from room #${room.roomCode}?`
    );
    if (!ok) return;
    setMessage('');
    setError('');
    try {
      const res = await kickParticipant({ roomId: room.id, userId: participant.userId }).unwrap();
      setMessage(res.message);
    } catch (err) {
      setError(err?.data?.message || 'Failed to kick participant.');
    }
  };

  const handleRecover = async (room) => {
    setMessage('');
    setError('');
    try {
      const res = await recoverTimer(room.id).unwrap();
      setMessage(res.message);
    } catch (err) {
      setError(err?.data?.message || 'Failed to recover room timer.');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl text-white tracking-tight">
            Room Emergency Controls
          </h1>
          <p className="text-sm text-slate-400">
            Force-close stuck rooms, recover overdue timers, or kick disruptive participants ({rooms.length} active)
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-100 hover:bg-slate-700 cursor-pointer"
        >
          {isFetching ? 'Syncing...' : 'Refresh'}
        </button>
      </div>

      {message ? (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-sm">
          {message}
        </div>
      ) : null}
      {error ? (
        <div className="px-4 py-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 text-sm">
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="text-slate-400 font-mono text-sm">Loading active rooms...</div>
      ) : rooms.length === 0 ? (
        <div className="rounded-xl bg-[#0b1526] border border-slate-800 p-8 text-center text-slate-400">
          No active rooms right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="rounded-xl bg-[#0b1526] border border-slate-800/90 p-4 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-bold text-amber-300">
                    #{room.roomCode}
                  </span>
                  <span className="font-semibold text-white">{room.roomName}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-sky-500/15 border border-sky-400/40 text-sky-300">
                    {room.status}
                    {room.phase ? ` • ${room.phase}` : ''}
                  </span>
                  {room.isOverdue ? (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-rose-500/20 border border-rose-400/50 text-rose-300">
                      TIMER OVERDUE
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {room.status === 'LIVE' ? (
                    <button
                      type="button"
                      disabled={isRecovering}
                      onClick={() => handleRecover(room)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-400/40 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
                    >
                      Recover Timer
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={isClosing}
                    onClick={() => handleForceClose(room)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/40 hover:bg-rose-500/25 cursor-pointer disabled:opacity-50"
                  >
                    Force Close Room
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-400 font-mono">
                Host: @{room.hostUsername} • {room.activeCount} active participant(s)
                {room.currentCategory ? ` • Category: ${room.currentCategory}` : ''}
              </div>

              <div className="flex flex-wrap gap-2">
                {room.participants.map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs"
                  >
                    <span className="text-white font-medium">
                      @{p.username}
                      {p.isHost ? ' ★' : ''}
                    </span>
                    {p.abbreviation ? (
                      <span className="text-slate-400 font-mono">{p.abbreviation}</span>
                    ) : null}
                    <button
                      type="button"
                      disabled={isKicking}
                      onClick={() => handleKick(room, p)}
                      className="text-rose-300 hover:text-rose-200 font-semibold cursor-pointer disabled:opacity-40"
                      title={`Kick @${p.username}`}
                    >
                      Kick
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
