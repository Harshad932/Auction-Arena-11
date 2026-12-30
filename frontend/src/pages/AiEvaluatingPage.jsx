import { useEffect, useMemo, useRef, useState } from 'react';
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
  { left: '6%', color: '#fbbf24', delay: '0s', duration: '2.8s' },
  { left: '14%', color: '#38bdf8', delay: '0.25s', duration: '3.0s' },
  { left: '22%', color: '#fde68a', delay: '0.5s', duration: '2.7s' },
  { left: '31%', color: '#34d399', delay: '0.15s', duration: '3.1s' },
  { left: '42%', color: '#f59e0b', delay: '0.4s', duration: '2.9s' },
  { left: '53%', color: '#60a5fa', delay: '0.1s', duration: '2.8s' },
  { left: '64%', color: '#fbbf24', delay: '0.35s', duration: '2.9s' },
  { left: '72%', color: '#f472b6', delay: '0.2s', duration: '3.2s' },
  { left: '81%', color: '#fde047', delay: '0.45s', duration: '2.8s' },
  { left: '90%', color: '#38bdf8', delay: '0.18s', duration: '3.0s' },
  { left: '95%', color: '#fbbf24', delay: '0.55s', duration: '2.7s' },
];

const FIREWORKS = [
  { top: '18%', left: '16%', color: '#fbbf24', delay: '0.1s' },
  { top: '22%', left: '84%', color: '#38bdf8', delay: '0.35s' },
  { top: '14%', left: '50%', color: '#f472b6', delay: '0.6s' },
  { top: '34%', left: '28%', color: '#34d399', delay: '0.9s' },
  { top: '30%', left: '74%', color: '#fde047', delay: '1.15s' },
];

const FIREWORK_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

const BALLOONS = [
  { left: '8%', color: '#fbbf24', delay: '0s', duration: '3.9s' },
  { left: '19%', color: '#38bdf8', delay: '0.35s', duration: '4.1s' },
  { left: '34%', color: '#f472b6', delay: '0.15s', duration: '4.0s' },
  { left: '66%', color: '#34d399', delay: '0.25s', duration: '4.2s' },
  { left: '80%', color: '#f59e0b', delay: '0.45s', duration: '3.8s' },
  { left: '91%', color: '#60a5fa', delay: '0.1s', duration: '4.1s' },
];

const TIER_META = {
  1: {
    title: 'CHAMPION',
    shortTag: 'Winner',
    cardClass: 'celeb-champion-card',
    rankBadgeClass: 'bg-amber-400 text-[#1c1300] border-amber-200',
    pillClass: 'bg-amber-400/20 border-amber-300/70 text-amber-200',
    rowClass: 'bg-amber-400/12 border-amber-400/50 hover:bg-amber-400/18',
    scoreClass: 'text-amber-300',
    icon: 'emoji_events',
  },
  2: {
    title: 'RUNNER-UP',
    shortTag: 'Runner-Up',
    cardClass: 'celeb-runnerup-card',
    rankBadgeClass: 'bg-slate-200 text-slate-950 border-white',
    pillClass: 'bg-slate-300/15 border-slate-200/60 text-slate-100',
    rowClass: 'bg-slate-300/10 border-slate-300/40 hover:bg-slate-300/15',
    scoreClass: 'text-slate-100',
    icon: 'military_tech',
  },
  3: {
    title: '3RD PLACE',
    shortTag: '3rd',
    cardClass: 'celeb-third-card',
    rankBadgeClass: 'bg-amber-600 text-white border-amber-400',
    pillClass: 'bg-amber-600/20 border-amber-500/60 text-amber-300',
    rowClass: 'bg-amber-600/12 border-amber-500/45 hover:bg-amber-600/18',
    scoreClass: 'text-amber-200',
    icon: 'workspace_premium',
  },
  4: {
    title: '4TH PLACE · PLAYOFF',
    shortTag: '4th',
    cardClass: 'celeb-fourth-card',
    rankBadgeClass: 'bg-sky-500 text-slate-950 border-sky-300',
    pillClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
    rowClass: 'bg-sky-500/10 border-sky-400/40 hover:bg-sky-500/16',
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
      <path
        d="M21 52C21 49.7909 22.7909 48 25 48H39C41.2091 48 43 49.7909 43 52V54H21V52Z"
        fill="#d97706"
        stroke="#fde68a"
        strokeWidth="1.5"
      />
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

function OneShotCelebration() {
  return (
    <div className="fixed inset-0 pointer-events-none z-30 overflow-hidden" aria-hidden="true">
      {FIREWORKS.map((fw, idx) => (
        <div
          key={`fw-${idx}`}
          className="celeb-firework"
          style={{ top: fw.top, left: fw.left, animationDelay: fw.delay }}
        >
          {FIREWORK_ANGLES.map((angle) => (
            <span
              key={angle}
              className="celeb-firework-ray"
              style={{
                '--ray-angle': `${angle}deg`,
                backgroundColor: fw.color,
                animationDelay: fw.delay,
              }}
            />
          ))}
        </div>
      ))}
      {BALLOONS.map((b, idx) => (
        <span
          key={`bl-${idx}`}
          className="celeb-balloon"
          style={{
            left: b.left,
            backgroundColor: b.color,
            animationDelay: b.delay,
            animationDuration: b.duration,
          }}
        />
      ))}
    </div>
  );
}

function PlayingXiDrawer({ slots }) {
  return (
    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
      {slots.map((slot) => (
        <div
          key={slot.player.playerId}
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#0b1220]/85 border border-[#1f2d43] text-[11.5px]"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-500 font-bold tabular-nums w-5 shrink-0">
              #{slot.slotNumber}
            </span>
            <span className="text-slate-100 truncate font-medium">{slot.player.fullName}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {slot.isCaptain ? (
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1c1300] text-[9.5px] font-extrabold">
                C
              </span>
            ) : null}
            {slot.isViceCaptain ? (
              <span className="px-1.5 py-0.5 rounded bg-sky-400 text-[#032030] text-[9.5px] font-extrabold">
                VC
              </span>
            ) : null}
            {slot.isWicketkeeper ? (
              <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9.5px] font-extrabold">
                WK
              </span>
            ) : null}
            <span className="text-[10px] text-slate-400 font-semibold ml-0.5">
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
  const [showCelebration, setShowCelebration] = useState(false);
  const [highlightedId, setHighlightedId] = useState(null);

  const cardRefs = useRef(new Map());
  const highlightTimerRef = useRef(null);
  const celebrationPlayedRef = useRef(false);

  const room = squadRes?.data?.room || null;
  const evaluation = squadRes?.data?.evaluation || null;
  const franchises = squadRes?.data?.franchises || [];
  const isHost = Boolean(room?.isHost);
  const activeRoomCode = room?.roomCode || roomCode;
  const evaluationCompleted = evaluation?.status === 'COMPLETED';
  const isDirectWinner = Boolean(evaluation?.isDirectWinner || evaluation?.provider === 'direct');

  // Play firecrackers + balloons + confetti ONCE when results load
  useEffect(() => {
    if (!evaluationCompleted || celebrationPlayedRef.current) return undefined;
    celebrationPlayedRef.current = true;
    setShowCelebration(true);
    const timer = window.setTimeout(() => setShowCelebration(false), 4800);
    return () => window.clearTimeout(timer);
  }, [evaluationCompleted]);

  useEffect(() => () => window.clearTimeout(highlightTimerRef.current), []);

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

  const setCardRef = (franchiseId) => (el) => {
    if (el) cardRefs.current.set(franchiseId, el);
    else cardRefs.current.delete(franchiseId);
  };

  const scrollToTeam = (franchiseId) => {
    const el = cardRefs.current.get(franchiseId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedId(franchiseId);
    window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((curr) => (curr === franchiseId ? null : curr));
    }, 1500);
  };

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
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      {SUB_SCORE_META.map((meta) => {
        const score = Number(team.subScores?.[meta.key] ?? 0);
        const pct = Math.min(Math.max((score / meta.max) * 100, 0), 100);
        return (
          <div
            key={meta.key}
            className="rounded-lg bg-[#0b1220]/75 border border-[#1f2d43] px-2.5 py-1.5 space-y-1"
          >
            <div className="flex items-center justify-between gap-1 text-[10.5px]">
              <span className="text-slate-300 font-medium truncate">{meta.label}</span>
              <span className="text-white font-bold tabular-nums shrink-0">
                {formatScore(score)}
                <span className="text-slate-500 font-normal">/{meta.max}</span>
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-[#1a2538] overflow-hidden">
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
    const isHighlighted = highlightedId === team.franchiseId;

    return (
      <section
        key={team.franchiseId}
        ref={setCardRef(team.franchiseId)}
        style={{ animationDelay: `${delayMs}ms` }}
        className={`celeb-card-enter p-3.5 sm:p-4 space-y-2.5 ${
          tier ? tier.cardClass : 'xi-panel'
        } ${isHighlighted ? 'celeb-target-highlight' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center font-headline text-[18px] shrink-0 ${
                tier ? tier.rankBadgeClass : 'bg-[#152031] border-[#2a3a52] text-slate-300'
              }`}
              aria-label={`Rank ${team.rank}`}
            >
              #{team.rank}
            </div>

            <div
              className="w-8 h-8 rounded-md flex items-center justify-center font-bold text-[10.5px] text-[#04101c] border border-white/15 shrink-0"
              style={{ backgroundColor: team.teamColour || '#38bdf8' }}
            >
              {team.abbreviation}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {tier ? (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[9.5px] font-extrabold uppercase tracking-wider ${tier.pillClass}`}
                  >
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                      {tier.icon}
                    </span>
                    {tier.title}
                  </span>
                ) : null}
                <h2 className="text-[15.5px] sm:text-[17px] font-extrabold text-white truncate">
                  {team.teamName}
                </h2>
                {isYou ? (
                  <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300">
                    You
                  </span>
                ) : null}
              </div>
              <p className="text-[12px] text-slate-300 mt-0.5 leading-snug">{team.reason}</p>
            </div>
          </div>

          <div className="text-right shrink-0 ml-auto">
            <div
              className={`font-headline text-[24px] leading-none tabular-nums ${
                tier ? tier.scoreClass : 'text-white'
              }`}
            >
              {formatScore(team.totalScore)}
              <span className="text-[11px] text-slate-400 font-sans font-semibold ml-1">/100</span>
            </div>
          </div>
        </div>

        {team.subScores ? renderSubScores(team) : null}

        {slots.length > 0 ? (
          <div>
            <button
              type="button"
              onClick={() => toggleXi(team.franchiseId)}
              className="text-[11px] font-semibold text-sky-300 hover:text-sky-200 underline-offset-4 hover:underline cursor-pointer"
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
      {showCelebration ? <OneShotCelebration /> : null}

      <header className="sticky top-0 z-20 border-b border-[#1f2d43] bg-[#0b1220]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-9 h-9 rounded-lg object-contain bg-[#09101c] border border-[#2a3f5f] p-1 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-headline text-[22px] sm:text-[26px] uppercase tracking-wide text-white leading-none truncate">
                {isDirectWinner ? 'Tournament Champion' : 'IPL Verdict & Winners'}
              </h1>
              <p className="text-[11.5px] text-slate-400 truncate mt-0.5">
                {room?.roomName || `Room #${activeRoomCode}`} · #{activeRoomCode}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLeaving || isClosing}
              onClick={handleLeave}
              className="px-3.5 py-1.5 rounded-lg bg-[#152031] border border-[#2a3a52] hover:bg-[#1e2d45] text-slate-100 text-[11.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {isLeaving ? 'Leaving...' : 'Leave Room'}
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={isClosing || isLeaving}
                onClick={() => setShowCloseConfirm(true)}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/60 hover:bg-rose-600 text-rose-200 hover:text-white text-[11.5px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {isClosing ? 'Closing...' : 'Close Room'}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row gap-4 items-start">
        {/* PERMANENT IPL-STYLE POINTS TABLE SIDEBAR */}
        {!isDirectWinner && rankedTeams.length > 0 ? (
          <aside
            className="w-full lg:w-[272px] shrink-0 lg:sticky lg:top-[74px] xi-panel p-3 space-y-2"
            aria-label="Points Table"
          >
            <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#1f2d43]">
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
                Points Table
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                PTS / 100
              </span>
            </div>

            <div className="space-y-1.5">
              {rankedTeams.map((team) => {
                const tier = TIER_META[team.rank] || null;
                const isYou = Boolean(franchiseById.get(team.franchiseId)?.isYou);
                return (
                  <button
                    key={team.franchiseId}
                    type="button"
                    onClick={() => scrollToTeam(team.franchiseId)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      tier
                        ? tier.rowClass
                        : 'bg-[#0b1220]/70 border-[#1f2d43] hover:bg-[#152031]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded text-[10.5px] font-extrabold flex items-center justify-center border shrink-0 tabular-nums ${
                          tier
                            ? tier.rankBadgeClass
                            : 'bg-[#152031] border-[#2a3a52] text-slate-300'
                        }`}
                      >
                        {team.rank}
                      </span>
                      <span
                        className="w-5 h-5 rounded text-[8.5px] font-extrabold text-[#04101c] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: team.teamColour || '#38bdf8' }}
                      >
                        {team.abbreviation.slice(0, 3)}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[12px] font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{team.teamName}</span>
                          {isYou ? (
                            <span className="text-[8.5px] font-extrabold text-sky-300 shrink-0">
                              YOU
                            </span>
                          ) : null}
                        </div>
                        {tier ? (
                          <div className={`text-[9px] font-extrabold uppercase tracking-wider ${tier.scoreClass}`}>
                            {tier.shortTag}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={`font-headline text-[17px] leading-none tabular-nums shrink-0 ${
                        tier ? tier.scoreClass : 'text-slate-100'
                      }`}
                    >
                      {formatScore(team.totalScore)}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        {/* MAIN EVALUATION CARDS COLUMN */}
        <main className="flex-1 min-w-0 w-full space-y-3.5">
          {errorMsg ? (
            <p className="text-[13px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded-lg px-4 py-2.5">
              {errorMsg}
            </p>
          ) : null}

          {/* COMPACT CHAMPION / DIRECT WINNER HERO */}
          {champion ? (
            <section
              ref={setCardRef(champion.franchiseId)}
              className={`celeb-champion-card celeb-card-enter p-4 sm:p-5 space-y-3 ${
                highlightedId === champion.franchiseId ? 'celeb-target-highlight' : ''
              }`}
            >
              {showCelebration
                ? CONFETTI_PIECES.map((piece, idx) => (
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
                  ))
                : null}

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="celeb-trophy-float shrink-0">
                    <TrophySvg className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_0_16px_rgba(251,191,36,0.65)]" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#1c1300] text-[10px] font-extrabold uppercase tracking-[0.14em]">
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        emoji_events
                      </span>
                      {isDirectWinner ? 'Winner · Only Qualified Team' : 'Champion · Rank #1'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-[10.5px] text-[#04101c] border border-amber-200/80 shrink-0"
                        style={{ backgroundColor: champion.teamColour || '#fbbf24' }}
                      >
                        {champion.abbreviation}
                      </span>
                      <h2 className="font-headline text-[24px] sm:text-[30px] uppercase tracking-wide text-white leading-none truncate">
                        {champion.teamName}
                      </h2>
                      {franchiseById.get(champion.franchiseId)?.isYou ? (
                        <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300">
                          You
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[12.5px] text-amber-50/90 leading-snug">{champion.reason}</p>
                  </div>
                </div>

                {!isDirectWinner && champion.totalScore !== null ? (
                  <div className="text-right shrink-0 ml-auto">
                    <div className="font-headline text-[34px] sm:text-[38px] text-amber-300 leading-none tabular-nums">
                      {formatScore(champion.totalScore)}
                      <span className="text-[13px] text-amber-100/70 font-sans font-semibold ml-1">
                        /100
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              {!isDirectWinner && champion.subScores ? (
                <div className="relative z-10">{renderSubScores(champion)}</div>
              ) : null}

              {(franchiseById.get(champion.franchiseId)?.playingXi?.slots || []).length > 0 ? (
                <div className="relative z-10">
                  <button
                    type="button"
                    onClick={() => toggleXi(champion.franchiseId)}
                    className="text-[11px] font-bold text-amber-200 hover:text-amber-100 underline-offset-4 hover:underline cursor-pointer"
                  >
                    {expandedXiIds.has(champion.franchiseId)
                      ? 'Hide Champion Playing XI'
                      : 'View Champion Playing XI (Batting Order)'}
                  </button>
                  {expandedXiIds.has(champion.franchiseId) ? (
                    <PlayingXiDrawer
                      slots={franchiseById.get(champion.franchiseId).playingXi.slots}
                    />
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
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400 px-0.5">
                Top Contenders
              </h3>
              {podiumRest.map((team, idx) => renderTeamCard(team, 100 + idx * 70))}
            </div>
          ) : null}

          {/* REMAINING TEAMS (#5+) */}
          {!isDirectWinner && otherTeams.length > 0 ? (
            <div className="space-y-2.5 pt-1">
              <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500 px-0.5">
                Other Franchises
              </h3>
              {otherTeams.map((team, idx) => renderTeamCard(team, 240 + idx * 50))}
            </div>
          ) : null}

          {/* EXCLUDED TEAMS (DISQUALIFIED / FORFEITED) */}
          {excludedTeams.length > 0 ? (
            <section className="xi-panel p-4 space-y-2.5">
              <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                {isDirectWinner ? 'Forfeited / Disqualified Teams' : 'Not Ranked'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {excludedTeams.map((team) => (
                  <div
                    key={team.franchiseId}
                    className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg bg-[#0b1220]/70 border border-[#1f2d43]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-bold text-[#04101c] border border-white/10 shrink-0"
                        style={{ backgroundColor: team.teamColour || '#475569' }}
                      >
                        {team.abbreviation}
                      </span>
                      <span className="text-[13px] font-semibold text-slate-200 truncate">
                        {team.teamName}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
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
      </div>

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
