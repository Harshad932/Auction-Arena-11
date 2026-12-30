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

const CONFETTI_PIECES = [
  { left: '6%', color: '#fbbf24', delay: '0s', duration: '3.6s' },
  { left: '14%', color: '#38bdf8', delay: '0.7s', duration: '4.1s' },
  { left: '22%', color: '#fde68a', delay: '1.2s', duration: '3.4s' },
  { left: '31%', color: '#34d399', delay: '0.3s', duration: '4.3s' },
  { left: '42%', color: '#f59e0b', delay: '1.6s', duration: '3.8s' },
  { left: '53%', color: '#60a5fa', delay: '0.2s', duration: '4.0s' },
  { left: '64%', color: '#fbbf24', delay: '1.1s', duration: '3.5s' },
  { left: '72%', color: '#f472b6', delay: '0.6s', duration: '4.2s' },
  { left: '81%', color: '#fde047', delay: '1.4s', duration: '3.7s' },
  { left: '90%', color: '#38bdf8', delay: '0.5s', duration: '4.1s' },
  { left: '95%', color: '#fbbf24', delay: '1.9s', duration: '3.6s' },
];

const TIER_META = {
  1: {
    title: 'CHAMPION',
    cardClass: 'celeb-champion-card',
    rankBadgeClass: 'bg-amber-400 text-[#1c1300] border-amber-200',
    pillClass: 'bg-amber-400/20 border-amber-300/70 text-amber-200',
    scoreClass: 'text-amber-300',
    icon: 'emoji_events',
  },
  2: {
    title: 'RUNNER-UP',
    cardClass: 'celeb-runnerup-card',
    rankBadgeClass: 'bg-slate-200 text-slate-950 border-white',
    pillClass: 'bg-slate-300/15 border-slate-200/60 text-slate-100',
    scoreClass: 'text-slate-100',
    icon: 'military_tech',
  },
  3: {
    title: '3RD PLACE',
    cardClass: 'celeb-third-card',
    rankBadgeClass: 'bg-amber-600 text-white border-amber-400',
    pillClass: 'bg-amber-600/20 border-amber-500/60 text-amber-300',
    scoreClass: 'text-amber-200',
    icon: 'workspace_premium',
  },
  4: {
    title: '4TH PLACE · PLAYOFF',
    cardClass: 'celeb-fourth-card',
    rankBadgeClass: 'bg-sky-500 text-slate-950 border-sky-300',
    pillClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
    scoreClass: 'text-sky-200',
    icon: 'stars',
  },
};

function formatScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0.0';
  return Number.isInteger(num) ? `${num}.0` : num.toFixed(1);
}

function TrophySvg({ className = 'w-12 h-12' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 10H46V24C46 31.732 39.732 38 32 38C24.268 38 18 31.732 18 24V10Z"
        fill="url(#trophyGold)"
        stroke="#fef08a"
        strokeWidth="2.5"
      />
      <path
        d="M18 15H11C11 23 13.5 27 19 28M46 15H53C53 23 50.5 27 45 28"
        stroke="#fbbf24"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <rect x="28" y="38" width="8" height="10" rx="2" fill="#f59e0b" />
      <path d="M21 52C21 49.7909 22.7909 48 25 48H39C41.2091 48 43 49.7909 43 52V54H21V52Z" fill="#d97706" stroke="#fde68a" strokeWidth="1.5" />
      <defs>
        <linearGradient id="trophyGold" x1="18" y1="10" x2="46" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fef08a" />
          <stop offset="0.5" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function PlayingXiDrawer({ slots }) {
  return (
    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      {slots.map((slot) => (
        <div
          key={slot.player.playerId}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0b1220]/85 border border-[#1f2d43] text-[12px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-500 font-bold tabular-nums w-5 shrink-0">
              #{slot.slotNumber}
            </span>
            <span className="text-slate-100 truncate font-medium">{slot.player.fullName}</span>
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
  );
}

export default function AiEvaluatingPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const { data: squadRes, isLoading, refetch } = useGetSquadStateQuery(roomCode, {
    skip: !roomCode,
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
  const isDirectWinner = Boolean(evaluation?.isDirectWinner || evaluation?.provider === 'direct');

  const franchiseById = useMemo(() => {
    const map = new Map();
    for (const f of franchises) map.set(f.id, f);
    return map;
  }, [franchises]);

  const rankedTeams = evaluation?.rankings || [];
  const excludedTeams = evaluation?.excludedTeams || [];
  const champion = rankedTeams[0] || null;
  const podiumRest = rankedTeams.filter((t) => t.rank >= 2 && t.rank <= 4);
  const otherTeams = rankedTeams.filter((t) => t.rank >= 5);

  useEffect(() => {
    const prev = document.title;
    document.title = isDirectWinner
      ? 'Auction Arena XI — Champion'
      : 'Auction Arena XI — Winners & Rankings';
    return () => {
      document.title = prev;
    };
  }, [isDirectWinner]);

  // Keep players browsing Finalized Teams instead of sitting on a blank waiting screen.
  useEffect(() => {
    if (!room) return;
    if (room.status === 'COMPLETED' || (room.status === 'EVALUATING' && !evaluationCompleted)) {
      navigate(`/rooms/${activeRoomCode}/finalized`, { replace: true });
    } else if (room.status === 'LIVE' || room.status === 'PAUSED') {
      navigate(`/rooms/${activeRoomCode}/auction`, { replace: true });
    } else if (room.status === 'WAITING' || room.status === 'READY') {
      navigate(
        room.isHost ? `/rooms/${activeRoomCode}` : `/rooms/${activeRoomCode}/participant`,
        { replace: true }
      );
    }
  }, [activeRoomCode, evaluationCompleted, navigate, room]);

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

  if (isLoading || !evaluationCompleted) {
    return (
      <div className="xi-shell items-center justify-center p-6">
        <p className="font-mono text-[13px] uppercase tracking-wider text-amber-300">
          Loading results...
        </p>
      </div>
    );
  }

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

  const renderSubScores = (team) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
      {SUB_SCORE_META.map((meta) => {
        const score = Number(team.subScores?.[meta.key] ?? 0);
        const pct = Math.min(Math.max((score / meta.max) * 100, 0), 100);
        return (
          <div
            key={meta.key}
            className="rounded-lg bg-[#0b1220]/75 border border-[#1f2d43] px-3 py-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="text-slate-300 font-medium whitespace-nowrap">{meta.label}</span>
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
  );

  const renderTeamCard = (team, delayMs = 0) => {
    const tier = TIER_META[team.rank] || null;
    const franchise = franchiseById.get(team.franchiseId) || null;
    const isYou = Boolean(franchise?.isYou);
    const slots = franchise?.playingXi?.slots || [];
    const xiOpen = expandedXiIds.has(team.franchiseId);

    return (
      <section
        key={team.franchiseId}
        style={{ animationDelay: `${delayMs}ms` }}
        className={`celeb-card-enter p-5 space-y-4 ${tier ? tier.cardClass : 'xi-panel'}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-xl border flex items-center justify-center font-headline text-[22px] shrink-0 ${
                tier ? tier.rankBadgeClass : 'bg-[#152031] border-[#2a3a52] text-slate-300'
              }`}
              aria-label={`Rank ${team.rank}`}
            >
              #{team.rank}
            </div>

            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-[12px] text-[#04101c] border border-white/15 shrink-0"
              style={{ backgroundColor: team.teamColour || '#38bdf8' }}
            >
              {team.abbreviation}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {tier ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold uppercase tracking-wider ${tier.pillClass}`}
                  >
                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                      {tier.icon}
                    </span>
                    {tier.title}
                  </span>
                ) : null}
                <h2 className="text-[18px] sm:text-[20px] font-extrabold text-white truncate">
                  {team.teamName}
                </h2>
                {isYou ? (
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300">
                    You
                  </span>
                ) : null}
              </div>
              <p className="text-[13px] text-slate-300 mt-1.5 leading-relaxed">{team.reason}</p>
            </div>
          </div>

          <div className="text-right shrink-0 ml-auto">
            <div
              className={`font-headline text-[30px] leading-none tabular-nums ${
                tier ? tier.scoreClass : 'text-white'
              }`}
            >
              {formatScore(team.totalScore)}
              <span className="text-[13px] text-slate-400 font-sans font-semibold ml-1">/ 100</span>
            </div>
          </div>
        </div>

        {team.subScores ? renderSubScores(team) : null}

        {slots.length > 0 ? (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => toggleXi(team.franchiseId)}
              className="text-[12px] font-semibold text-sky-300 hover:text-sky-200 underline-offset-4 hover:underline cursor-pointer"
            >
              {xiOpen ? 'Hide Playing XI' : 'View Playing XI (Batting Order)'}
            </button>
            {xiOpen ? <PlayingXiDrawer slots={slots} /> : null}
          </div>
        ) : null}
      </section>
    );
  };

  return (
    <div className="xi-shell relative overflow-x-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_75%_40%_at_50%_0%,rgba(251,191,36,0.16),transparent_68%)]" />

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
                {isDirectWinner ? 'Tournament Champion' : 'IPL Verdict & Winners'}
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

      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {errorMsg ? (
          <p className="text-[13px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded-lg px-4 py-2.5">
            {errorMsg}
          </p>
        ) : null}

        {/* CHAMPION / DIRECT WINNER CELEBRATION HERO */}
        {champion ? (
          <section className="celeb-champion-card celeb-card-enter p-6 sm:p-7 space-y-5">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="celeb-confetti-piece"
                style={{
                  left: piece.left,
                  backgroundColor: piece.color,
                  animationDelay: piece.delay,
                  animationDuration: piece.duration,
                }}
                aria-hidden="true"
              />
            ))}

            <div className="relative z-10 flex flex-col items-center text-center gap-3">
              <div className="celeb-trophy-float">
                <TrophySvg className="w-16 h-16 drop-shadow-[0_0_20px_rgba(251,191,36,0.65)]" />
              </div>

              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-400 text-[#1c1300] text-[11.5px] font-extrabold uppercase tracking-[0.14em] shadow-lg">
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  emoji_events
                </span>
                {isDirectWinner ? 'Winner · Only Qualified Team' : 'Champion · Rank #1'}
              </span>

              <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                <span
                  className="w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-[13px] text-[#04101c] border-2 border-amber-200/80 shadow-md"
                  style={{ backgroundColor: champion.teamColour || '#fbbf24' }}
                >
                  {champion.abbreviation}
                </span>
                <h2 className="font-headline text-[30px] sm:text-[38px] uppercase tracking-wide text-white leading-none">
                  {champion.teamName}
                </h2>
                {franchiseById.get(champion.franchiseId)?.isYou ? (
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300">
                    You
                  </span>
                ) : null}
              </div>

              {!isDirectWinner && champion.totalScore !== null ? (
                <div className="font-headline text-[42px] sm:text-[48px] text-amber-300 leading-none tabular-nums">
                  {formatScore(champion.totalScore)}
                  <span className="text-[16px] text-amber-100/70 font-sans font-semibold ml-1.5">
                    / 100
                  </span>
                </div>
              ) : null}

              <p className="text-[14px] text-amber-50/90 max-w-2xl leading-relaxed">
                {champion.reason}
              </p>
            </div>

            {!isDirectWinner && champion.subScores ? (
              <div className="relative z-10">{renderSubScores(champion)}</div>
            ) : null}

            {(franchiseById.get(champion.franchiseId)?.playingXi?.slots || []).length > 0 ? (
              <div className="relative z-10 text-center">
                <button
                  type="button"
                  onClick={() => toggleXi(champion.franchiseId)}
                  className="text-[12px] font-bold text-amber-200 hover:text-amber-100 underline-offset-4 hover:underline cursor-pointer"
                >
                  {expandedXiIds.has(champion.franchiseId)
                    ? 'Hide Champion Playing XI'
                    : 'View Champion Playing XI (Batting Order)'}
                </button>
                {expandedXiIds.has(champion.franchiseId) ? (
                  <div className="text-left">
                    <PlayingXiDrawer
                      slots={franchiseById.get(champion.franchiseId).playingXi.slots}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : (
          <div className="xi-panel p-6 text-center text-slate-300 text-[14px]">
            No qualified Playing XIs were available for ranking.
          </div>
        )}

        {/* TOP 4 PODIUM CONTENDERS (#2, #3, #4) */}
        {!isDirectWinner && podiumRest.length > 0 ? (
          <div className="space-y-4">
            <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
              Top Contenders
            </h3>
            {podiumRest.map((team, idx) => renderTeamCard(team, 120 + idx * 90))}
          </div>
        ) : null}

        {/* REMAINING TEAMS (#5+) */}
        {!isDirectWinner && otherTeams.length > 0 ? (
          <div className="space-y-3 pt-1">
            <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-500">
              Other Franchises
            </h3>
            {otherTeams.map((team, idx) => renderTeamCard(team, 320 + idx * 60))}
          </div>
        ) : null}

        {/* EXCLUDED TEAMS (DISQUALIFIED / FORFEITED) */}
        {excludedTeams.length > 0 ? (
          <section className="xi-panel p-5 space-y-3">
            <h3 className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
              {isDirectWinner ? 'Forfeited / Disqualified Teams' : 'Not Ranked'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {excludedTeams.map((team) => (
                <div
                  key={team.franchiseId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0b1220]/70 border border-[#1f2d43]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-md flex items-center justify-center text-[11px] font-bold text-[#04101c] border border-white/10 shrink-0"
                      style={{ backgroundColor: team.teamColour || '#475569' }}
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
        open={Boolean(newHostModal)}
        roomName={room?.roomName}
        roomCode={activeRoomCode}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />
    </div>
  );
}
