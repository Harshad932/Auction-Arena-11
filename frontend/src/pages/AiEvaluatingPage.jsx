import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useGetSquadStateQuery,
  useLeavePostAuctionRoomMutation,
} from '../features/squad/squadApi';
import { useDeleteRoomMutation } from '../features/rooms/roomsApi';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';
import '../features/squad/squad.css';

const SUB_SCORE_META = [
  { key: 'battingAndPositions', label: 'Batting & Order', max: 30, barClass: 'bg-sky-400' },
  { key: 'bowling', label: 'Bowling', max: 25, barClass: 'bg-emerald-400' },
  { key: 'balance', label: 'Balance', max: 25, barClass: 'bg-indigo-400' },
  { key: 'captaincyAndKeeping', label: 'C & WK', max: 10, barClass: 'bg-amber-400' },
  { key: 'titleCeiling', label: 'Title Ceiling', max: 10, barClass: 'bg-rose-400' },
];

function formatScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0.0';
  return Number.isInteger(num) ? `${num}.0` : num.toFixed(1);
}

function getRankBadgeClass(rank) {
  if (rank === 1) return 'bg-amber-400/20 border-amber-400/70 text-amber-300';
  if (rank === 2) return 'bg-slate-300/15 border-slate-300/50 text-slate-200';
  if (rank === 3) return 'bg-orange-400/15 border-orange-400/50 text-orange-300';
  return 'bg-[#152031] border-[#2a3a52] text-slate-300';
}

export default function AiEvaluatingPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const [isEvalDone, setIsEvalDone] = useState(false);
  const { data: squadRes, refetch } = useGetSquadStateQuery(roomCode, {
    skip: !roomCode,
    pollingInterval: isEvalDone ? 0 : 3000,
  });

  const [leavePostAuction, { isLoading: isLeaving }] = useLeavePostAuctionRoomMutation();
  const [deleteRoom, { isLoading: isClosing }] = useDeleteRoomMutation();
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [newHostModal, setNewHostModal] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [expandedXiIds, setExpandedXiIds] = useState(() => new Set());

  const room = squadRes?.data?.room || null;
  const evaluation = squadRes?.data?.evaluation || null;
  const franchises = squadRes?.data?.franchises || [];
  const isHost = Boolean(room?.isHost);
  const activeRoomCode = room?.roomCode || roomCode;
  const evaluationCompleted = evaluation?.status === 'COMPLETED';

  useEffect(() => {
    setIsEvalDone(evaluationCompleted);
  }, [evaluationCompleted]);

  const franchiseById = useMemo(() => {
    const map = new Map();
    for (const f of franchises) {
      map.set(f.id, f);
    }
    return map;
  }, [franchises]);

  const rankedTeams = evaluation?.rankings || [];
  const excludedTeams = evaluation?.excludedTeams || [];

  useEffect(() => {
    const prev = document.title;
    document.title = evaluationCompleted
      ? 'Auction Arena XI — Results'
      : 'Auction Arena XI — AI Evaluating';
    return () => {
      document.title = prev;
    };
  }, [evaluationCompleted]);

  // If someone visits /evaluating before the room has entered EVALUATING, redirect safely.
  useEffect(() => {
    if (!room) return;
    if (room.status === 'COMPLETED') {
      navigate(`/rooms/${activeRoomCode}/finalized`, { replace: true });
    } else if (room.status === 'LIVE' || room.status === 'PAUSED') {
      navigate(`/rooms/${activeRoomCode}/auction`, { replace: true });
    } else if (room.status === 'WAITING' || room.status === 'READY') {
      navigate(
        room.isHost ? `/rooms/${activeRoomCode}` : `/rooms/${activeRoomCode}/participant`,
        { replace: true }
      );
    }
  }, [activeRoomCode, navigate, room]);

  useEffect(() => {
    if (!accessToken || !activeRoomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const join = () => sock.emit('room:join', activeRoomCode);
    const onClosed = () => navigate('/dashboard', { replace: true });
    const onRemoved = () => navigate('/dashboard', { replace: true });
    const onUpdated = () => refetch();
    const onEvalCompleted = () => refetch();
    const onHostTransferred = (payload) => {
      if (currentUser?.id && payload?.newHostUserId === currentUser.id) {
        setNewHostModal({ reason: payload.reason || 'HOST_LEFT' });
      }
      refetch();
    };

    if (sock.connected) join();
    sock.on('connect', join);
    sock.on('room:closed', onClosed);
    sock.on('room:participantRemoved', onRemoved);
    sock.on('squad:updated', onUpdated);
    sock.on('squad:evaluationCompleted', onEvalCompleted);
    sock.on('room:hostTransferred', onHostTransferred);

    return () => {
      sock.off('connect', join);
      sock.off('room:closed', onClosed);
      sock.off('room:participantRemoved', onRemoved);
      sock.off('squad:updated', onUpdated);
      sock.off('squad:evaluationCompleted', onEvalCompleted);
      sock.off('room:hostTransferred', onHostTransferred);
      if (room?.id) sock.emit('room:leave', room.id);
    };
  }, [accessToken, activeRoomCode, currentUser?.id, navigate, refetch, room?.id]);

  const toggleXi = (franchiseId) => {
    setExpandedXiIds((prev) => {
      const next = new Set(prev);
      if (next.has(franchiseId)) next.delete(franchiseId);
      else next.add(franchiseId);
      return next;
    });
  };

  const handleLeave = async () => {
    if (isLeaving || isClosing) return;
    setErrorMsg('');
    try {
      await leavePostAuction(activeRoomCode).unwrap();
    } catch {
      // Proceed to dashboard gracefully
    }
    navigate('/dashboard', { replace: true });
  };

  const handleCloseRoom = async () => {
    if (!isHost || isClosing) return;
    setErrorMsg('');
    try {
      await deleteRoom(activeRoomCode).unwrap();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err?.status === 404 || err?.data?.error?.code === 'ROOM_NOT_FOUND') {
        navigate('/dashboard', { replace: true });
        return;
      }
      setShowCloseConfirm(false);
      setErrorMsg(err?.data?.message || 'Unable to close room right now.');
    }
  };

  const closeDialog = isHost && showCloseConfirm ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#101827] border border-rose-500/50 p-5 space-y-4 shadow-2xl text-left">
        <h2 className="text-[16px] font-bold text-white uppercase">Close Room?</h2>
        <p className="text-[13px] text-slate-300">
          This will end the session for everyone and permanently delete this room’s auction data.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={isClosing}
            onClick={() => setShowCloseConfirm(false)}
            className="px-3.5 py-2 rounded-lg border border-[#334155] bg-[#152031] text-slate-200 text-[12px] font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isClosing}
            onClick={handleCloseRoom}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-bold uppercase cursor-pointer"
          >
            {isClosing ? 'Closing...' : 'Close Room'}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (!evaluationCompleted) {
    return (
      <div className="xi-shell items-center justify-center p-6 text-center relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_60%_45%_at_50%_40%,rgba(56,189,248,0.16),transparent_70%)]" />

        <div className="relative z-10 max-w-md w-full xi-panel p-8 flex flex-col items-center gap-5 shadow-2xl">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <span className="ai-pulse-ring absolute inset-0 rounded-full border-2 border-sky-400/60" />
            <span className="ai-pulse-ring-delay absolute inset-0 rounded-full border-2 border-amber-400/50" />
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-14 h-14 rounded-xl object-contain bg-[#09101c] border border-[#2a3f5f] p-1 relative z-10"
            />
          </div>

          <div className="space-y-2">
            <h1 className="font-headline text-[30px] uppercase tracking-wide text-white leading-tight">
              AI Evaluating
            </h1>
            <p className="text-[14px] text-slate-300 leading-relaxed">
              Analyzing all locked Playing XIs for{' '}
              <strong className="text-sky-300">{room?.roomName || `Room #${activeRoomCode}`}</strong>
              {' '}based on batting order, bowling variety, balance, and IPL title strength.
            </p>
          </div>

          {errorMsg ? (
            <p className="text-[12.5px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded-lg px-3 py-2 w-full">
              {errorMsg}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
            <button
              type="button"
              disabled={isLeaving || isClosing}
              onClick={handleLeave}
              className="flex-1 min-w-[140px] px-4 py-2.5 rounded-lg bg-[#152031] border border-[#2a3a52] hover:bg-[#1e2d45] text-slate-100 text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {isLeaving ? 'Leaving...' : 'Leave Room'}
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={isClosing || isLeaving}
                onClick={() => setShowCloseConfirm(true)}
                className="flex-1 min-w-[140px] px-4 py-2.5 rounded-lg bg-rose-600/20 border border-rose-500/60 hover:bg-rose-600 text-rose-200 hover:text-white text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isClosing ? 'Closing...' : 'Close Room'}
              </button>
            ) : null}
          </div>
        </div>

        {closeDialog}
        <NewHostDialog
          isOpen={Boolean(newHostModal)}
          reason={newHostModal?.reason}
          onClose={() => setNewHostModal(null)}
        />
      </div>
    );
  }

  return (
    <div className="xi-shell relative overflow-x-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_65%_35%_at_50%_0%,rgba(245,158,11,0.12),transparent_70%)]" />

      <header className="relative z-10 border-b border-[#1f2d43] bg-[#0b1220]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-10 h-10 rounded-lg object-contain bg-[#09101c] border border-[#2a3f5f] p-1 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-headline text-[24px] sm:text-[28px] uppercase tracking-wide text-white leading-none truncate">
                AI Rankings
              </h1>
              <p className="text-[12px] text-slate-400 truncate mt-1">
                {room?.roomName || `Room #${activeRoomCode}`} · #{activeRoomCode}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLeaving || isClosing}
              onClick={handleLeave}
              className="px-3.5 py-2 rounded-lg bg-[#152031] border border-[#2a3a52] hover:bg-[#1e2d45] text-slate-100 text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {isLeaving ? 'Leaving...' : 'Leave Room'}
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={isClosing || isLeaving}
                onClick={() => setShowCloseConfirm(true)}
                className="px-3.5 py-2 rounded-lg bg-rose-600/20 border border-rose-500/60 hover:bg-rose-600 text-rose-200 hover:text-white text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isClosing ? 'Closing...' : 'Close Room'}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {errorMsg ? (
          <p className="text-[13px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded-lg px-4 py-2.5">
            {errorMsg}
          </p>
        ) : null}

        {rankedTeams.length === 0 ? (
          <div className="xi-panel p-6 text-center text-slate-300 text-[14px]">
            No qualified Playing XIs were available for ranking.
          </div>
        ) : (
          <div className="space-y-4">
            {rankedTeams.map((team) => {
              const isChampion = team.rank === 1;
              const franchise = franchiseById.get(team.franchiseId) || null;
              const isYou = Boolean(franchise?.isYou);
              const slots = franchise?.playingXi?.slots || [];
              const xiOpen = expandedXiIds.has(team.franchiseId);

              return (
                <section
                  key={team.franchiseId}
                  className={
                    isChampion
                      ? 'rounded-xl bg-gradient-to-br from-[#131d30] via-[#101827] to-[#17160c] border-2 border-amber-400/70 p-5 shadow-[0_0_32px_-12px_rgba(245,158,11,0.45)] space-y-4'
                      : 'xi-panel p-5 space-y-4'
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-12 h-12 rounded-xl border flex items-center justify-center font-headline text-[22px] shrink-0 ${getRankBadgeClass(team.rank)}`}
                        aria-label={`Rank ${team.rank}`}
                      >
                        #{team.rank}
                      </div>

                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-[12px] text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: team.teamColour || '#1e293b' }}
                      >
                        {team.abbreviation}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[18px] sm:text-[20px] font-bold text-white truncate">
                            {team.teamName}
                          </h2>
                          {isYou ? (
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300">
                              You
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[13px] text-slate-300 mt-1 leading-relaxed">
                          {team.reason}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-auto">
                      <div
                        className={`font-headline text-[30px] leading-none tabular-nums ${
                          isChampion ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {formatScore(team.totalScore)}
                        <span className="text-[14px] text-slate-400 font-sans font-semibold ml-1">
                          / 100
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
                    {SUB_SCORE_META.map((meta) => {
                      const score = Number(team.subScores?.[meta.key] ?? 0);
                      const pct = Math.min(Math.max((score / meta.max) * 100, 0), 100);
                      return (
                        <div
                          key={meta.key}
                          className="rounded-lg bg-[#0b1220]/70 border border-[#1f2d43] px-3 py-2.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px]">
                            <span className="text-slate-300 font-medium truncate">{meta.label}</span>
                            <span className="text-white font-bold tabular-nums shrink-0">
                              {formatScore(score)}
                              <span className="text-slate-500 font-medium">/{meta.max}</span>
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#1a2538] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${meta.barClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {slots.length > 0 ? (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => toggleXi(team.franchiseId)}
                        className="text-[12px] font-semibold text-sky-300 hover:text-sky-200 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {xiOpen ? 'Hide Playing XI' : 'View Playing XI (Batting Order)'}
                      </button>

                      {xiOpen ? (
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {slots.map((slot) => (
                            <div
                              key={slot.player.playerId}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0b1220]/80 border border-[#1f2d43] text-[12px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-slate-500 font-bold tabular-nums w-5 shrink-0">
                                  #{slot.slotNumber}
                                </span>
                                <span className="text-slate-100 truncate font-medium">
                                  {slot.player.fullName}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {slot.isCaptain ? (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1c1300] text-[10px] font-extrabold">
                                    C
                                  </span>
                                ) : null}
                                {slot.isViceCaptain ? (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-400 text-[#032030] text-[10px] font-extrabold">
                                    VC
                                  </span>
                                ) : null}
                                {slot.isWicketkeeper ? (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[10px] font-extrabold">
                                    WK
                                  </span>
                                ) : null}
                                <span className="text-[10.5px] text-slate-400 font-semibold ml-1">
                                  {slot.player.shortRole}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        )}

        {excludedTeams.length > 0 ? (
          <section className="xi-panel p-5 space-y-3">
            <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-400">
              Not Ranked
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {excludedTeams.map((team) => (
                <div
                  key={team.franchiseId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0b1220]/70 border border-[#1f2d43]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-md flex items-center justify-center text-[11px] font-bold text-white border border-white/10 shrink-0"
                      style={{ backgroundColor: team.teamColour || '#1e293b' }}
                    >
                      {team.abbreviation}
                    </span>
                    <span className="text-[13.5px] font-semibold text-slate-200 truncate">
                      {team.teamName}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                      team.reason === 'DISQUALIFIED'
                        ? 'bg-rose-500/10 border-rose-400/40 text-rose-300'
                        : 'bg-amber-500/10 border-amber-400/40 text-amber-300'
                    }`}
                  >
                    {team.reason === 'DISQUALIFIED' ? 'Disqualified' : 'Forfeited'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      {closeDialog}
      <NewHostDialog
        isOpen={Boolean(newHostModal)}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />
    </div>
  );
}
