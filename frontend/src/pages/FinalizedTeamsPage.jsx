import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useBeginAiEvaluationMutation,
  useGetSquadStateQuery,
  useLeavePostAuctionRoomMutation,
} from '../features/squad/squadApi';
import PlayerCardModal from '../features/squad/components/PlayerCardModal';
import SquadHostControlsDrawer from '../features/squad/components/SquadHostControlsDrawer';
import { Portrait, formatMoneyCr } from '../features/auction/components/AuctionVisuals';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';
import '../features/squad/squad.css';

export default function FinalizedTeamsPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const [evalPollingActive, setEvalPollingActive] = useState(false);
  const { data: squadRes, isLoading, error, refetch } = useGetSquadStateQuery(roomCode, {
    skip: !roomCode,
    pollingInterval: evalPollingActive ? 2000 : 4000,
  });
  const [beginEval, { isLoading: isBeginningEval }] = useBeginAiEvaluationMutation();
  const [leavePostAuction, { isLoading: isLeaving }] = useLeavePostAuctionRoomMutation();

  const squadState = squadRes?.data || null;
  const room = squadState?.room || null;
  const evaluation = squadState?.evaluation || null;
  const isEvalCompleted = evaluation?.status === 'COMPLETED';
  const isEvaluating = room?.status === 'EVALUATING' && !isEvalCompleted;
  const franchises = squadState?.franchises || [];
  const stats = squadState?.stats || {};
  const myFranchise = squadState?.myFranchise || null;
  const isHost = Boolean(room?.isHost);

  useEffect(() => {
    setEvalPollingActive(isEvaluating);
  }, [isEvaluating]);

  const [viewMode, setViewMode] = useState('INSIGHTS'); // 'INSIGHTS' | 'TEAM'
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [selectedCard, setSelectedCard] = useState(null);
  const [hostOpen, setHostOpen] = useState(false);
  const [newHostModal, setNewHostModal] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const auctionInsights = squadState?.auctionInsights || null;

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (!franchises.length) return;
    if (selectedTeamId && franchises.some((f) => f.id === selectedTeamId)) return;
    const ownLocked = franchises.find((f) => f.isYou && f.status === 'LOCKED');
    const anyLocked = franchises.find((f) => f.status === 'LOCKED');
    const own = franchises.find((f) => f.isYou);
    setSelectedTeamId((ownLocked || anyLocked || own || franchises[0]).id);
  }, [franchises, selectedTeamId]);

  useEffect(() => {
    if (isEvalCompleted && room?.roomCode) {
      navigate(`/rooms/${room.roomCode}/evaluating`, { replace: true });
      return;
    }
    if (room?.status === 'COMPLETED' && myFranchise?.canSelectXi) {
      navigate(`/rooms/${room.roomCode}/playing-xi`, { replace: true });
    }
  }, [isEvalCompleted, myFranchise?.canSelectXi, navigate, room?.roomCode, room?.status]);

  useEffect(() => {
    const prev = document.title;
    document.title = room?.roomName
      ? `Auction Arena XI — Finalized XIs (${room.roomName})`
      : 'Auction Arena XI — Finalized Playing XIs';
    return () => {
      document.title = prev;
    };
  }, [room?.roomName]);

  useEffect(() => {
    if (!accessToken || !room?.roomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const join = () => sock.emit('room:join', room.roomCode);
    const onUpdated = () => refetch();
    const onEvalStarted = () => {
      showToast('AI evaluation started — feel free to keep viewing teams!');
      refetch();
    };
    const onEvalCompleted = () => navigate(`/rooms/${room.roomCode}/evaluating`, { replace: true });
    const onHostTransferred = (payload) => {
      if (currentUser?.id && payload?.newHostUserId === currentUser.id) {
        setNewHostModal({ reason: payload.reason || 'HOST_LEFT' });
      } else if (payload?.newHostUsername) {
        showToast(`@${payload.newHostUsername} is now the room host.`);
      }
      refetch();
    };
    const onClosed = () => navigate('/dashboard', { replace: true });
    const onRemoved = () => navigate('/dashboard', { replace: true });

    if (sock.connected) join();
    sock.on('connect', join);
    sock.on('squad:updated', onUpdated);
    sock.on('squad:evaluationStarted', onEvalStarted);
    sock.on('squad:evaluationCompleted', onEvalCompleted);
    sock.on('room:hostTransferred', onHostTransferred);
    sock.on('room:closed', onClosed);
    sock.on('room:participantRemoved', onRemoved);

    return () => {
      sock.off('connect', join);
      sock.off('squad:updated', onUpdated);
      sock.off('squad:evaluationStarted', onEvalStarted);
      sock.off('squad:evaluationCompleted', onEvalCompleted);
      sock.off('room:hostTransferred', onHostTransferred);
      sock.off('room:closed', onClosed);
      sock.off('room:participantRemoved', onRemoved);
      sock.emit('room:leave', room.id);
    };
  }, [accessToken, currentUser?.id, navigate, refetch, room?.id, room?.roomCode]);

  const showToast = (msg) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const selectedTeam = useMemo(
    () => franchises.find((f) => f.id === selectedTeamId) || null,
    [franchises, selectedTeamId]
  );

  const lockedXi = selectedTeam?.playingXi || null;
  const captainSlot = lockedXi?.slots?.find((s) => s.isCaptain) || lockedXi?.slots?.[0] || null;
  const otherSlots = lockedXi?.slots?.filter((s) => s !== captainSlot) || [];

  const handleBackToDashboard = async () => {
    if (!room?.roomCode || isLeaving) return;
    try {
      await leavePostAuction(room.roomCode).unwrap();
    } catch {
      // Navigate back cleanly
    }
    navigate('/dashboard', { replace: true });
  };

  const handleBeginEvaluation = async () => {
    if (!isHost || !stats.canBeginEvaluation || isBeginningEval || isEvaluating) return;
    try {
      const res = await beginEval(room.roomCode).unwrap();
      if (res?.data?.evaluation?.status === 'COMPLETED') {
        navigate(`/rooms/${room.roomCode}/evaluating`, { replace: true });
        return;
      }
      showToast('AI evaluation started — you can keep browsing teams!');
      refetch();
    } catch (err) {
      showToast(err?.data?.message || 'Unable to begin AI evaluation right now.');
    }
  };

  if (isLoading) {
    return (
      <div className="xi-shell items-center justify-center p-6">
        <p className="font-mono text-[13px] uppercase tracking-wider text-sky-400">
          Loading finalized Playing XIs...
        </p>
      </div>
    );
  }

  if (error || !squadState || !room) {
    return (
      <div className="xi-shell items-center justify-center p-6 gap-4 text-center">
        <h1 className="font-headline text-[28px] uppercase text-white">Teams Unavailable</h1>
        <p className="text-[14px] text-slate-300 max-w-md">
          {error?.data?.message || 'Could not load finalized Playing XIs.'}
        </p>
        <Link
          to="/dashboard"
          className="px-4 py-2 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-300 font-mono text-[12px] uppercase"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const allLocked = stats.totalTeams > 0 && stats.lockedTeams === stats.totalTeams;
  const noWinner = Boolean(stats.noWinner);
  const readyForEval =
    stats.totalTeams > 0 && stats.selectingTeams === 0 && stats.lockedTeams >= 1;
  const allReadyLabel = noWinner
    ? 'NO WINNER • 0 QUALIFIED'
    : isEvaluating
      ? 'AI EVALUATING...'
      : allLocked
        ? `ALL ${stats.totalTeams} TEAMS LOCKED`
        : readyForEval
          ? `${stats.lockedTeams} LOCKED • ${(stats.incompleteTeams || 0) + (stats.forfeitedTeams || 0)} OUT`
          : stats.incompleteTeams > 0 || stats.forfeitedTeams > 0
            ? `${stats.lockedTeams}/${stats.totalTeams} LOCKED • ${(stats.incompleteTeams || 0) + (stats.forfeitedTeams || 0)} OUT`
            : `${stats.lockedTeams}/${stats.totalTeams} TEAMS LOCKED`;

  const footerMessage = noWinner
    ? 'No Winner — No franchise reached 15 players. Results remain available for 30 minutes before cleanup.'
    : isEvaluating
      ? 'AI is evaluating all locked Playing XIs — keep viewing teams until results open automatically.'
      : allLocked
        ? `All ${stats.totalTeams} franchises have locked their Playing XI.`
        : readyForEval
          ? `${stats.incompleteTeams || 0} disqualified, ${stats.forfeitedTeams || 0} forfeited. All qualified teams are locked and ready for AI evaluation.`
          : `Waiting for ${stats.selectingTeams} qualified franchise(s) to lock their Playing XI.`;

  return (
    <div className="xi-shell lg:h-screen lg:overflow-hidden overflow-x-hidden">
      {/* NAVBAR */}
      <header className="h-[50px] px-4 bg-[#0d1524] border-b border-[#1f2d43] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI"
            className="w-7 h-7 rounded object-contain bg-[#09101c] border border-[#243248] p-0.5 shrink-0"
          />
          <span className="text-[13px] font-bold tracking-wide text-slate-100 whitespace-nowrap uppercase truncate">
            {room.roomName} <span className="text-slate-500 mx-0.5">·</span> #{room.roomCode}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-[10.5px] font-bold tracking-wider uppercase whitespace-nowrap ${
            allLocked
              ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-400'
              : 'bg-amber-500/15 border border-amber-400/35 text-amber-300'
          }`}
        >
          {allReadyLabel}
          <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
            lock
          </span>
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {isHost ? (
            <button
              type="button"
              onClick={() => setHostOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-md border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[10.5px] font-bold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap"
            >
              ⚙ Host Controls
            </button>
          ) : null}
          <button
            type="button"
            disabled={isLeaving}
            onClick={handleBackToDashboard}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#152031] border border-[#2a3a52] hover:bg-[#1d2b42] text-slate-200 text-[11px] font-semibold tracking-wide uppercase transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
              arrow_back
            </span>
            {isLeaving ? 'Leaving...' : 'Back'}
          </button>
        </div>
      </header>

      {/* MAIN 2-PANE SINGLE-SCREEN BODY */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT SIDEBAR: AUCTION INSIGHTS + DETAILED FRANCHISE CARDS */}
        <aside
          className="lg:w-[258px] shrink-0 bg-[#0b1322] border-b lg:border-b-0 lg:border-r border-[#1f2d43] p-3 flex flex-col gap-2.5 lg:overflow-y-auto"
          aria-label="Insights and Franchises"
        >
          <button
            type="button"
            onClick={() => setViewMode('INSIGHTS')}
            className="fin-team-tab p-3 text-left flex items-center gap-2.5 cursor-pointer relative min-w-0 shrink-0"
            style={
              viewMode === 'INSIGHTS'
                ? {
                    borderColor: '#fbbf24',
                    boxShadow: '0 0 20px -8px rgba(251,191,36,0.75)',
                    background:
                      'linear-gradient(145deg, rgba(251,191,36,0.16), #0d1626)',
                  }
                : undefined
            }
          >
            <span className="w-8 h-8 rounded-md bg-amber-400/20 border border-amber-400/50 text-amber-300 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                insights
              </span>
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[12.5px] font-extrabold text-white uppercase truncate">
                Auction Insights
              </div>
              <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                Top buys across all 5 roles
              </div>
            </div>
          </button>

          <div className="text-[11px] font-extrabold tracking-wider text-slate-300 uppercase px-0.5 pt-1 shrink-0">
            {`Franchises (${franchises.length})`}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {franchises.map((f) => {
              const active = viewMode === 'TEAM' && f.id === selectedTeam?.id;
              const isLocked = f.status === 'LOCKED';
              const isDq = f.status === 'INCOMPLETE';
              const isForfeited = f.status === 'FORFEITED';

              const pillLabel = isLocked
                ? 'XI LOCKED ✓'
                : isForfeited
                  ? 'FORFEITED (AFK)'
                  : isDq
                    ? 'DISQUALIFIED'
                    : 'SELECTING...';
              const pillCls = isLocked
                ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300'
                : isForfeited
                  ? 'bg-rose-500/15 border border-rose-400/40 text-rose-300'
                  : isDq
                    ? 'bg-amber-500/15 border border-amber-400/40 text-amber-300'
                    : 'bg-sky-500/15 border border-sky-400/35 text-sky-300';

              const playersLine =
                isLocked && f.playingXi
                  ? `11 / 11 Players · ${f.playingXi.osCount} / 4 OS`
                  : isDq
                    ? `${f.squadCount} / 15 Squad · ${f.overseasCount} OS`
                    : `${f.squadCount} / 20 Squad · ${f.overseasCount} OS`;

              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setSelectedTeamId(f.id);
                    setViewMode('TEAM');
                  }}
                  className="fin-team-tab p-3 text-left flex flex-col gap-2 cursor-pointer relative min-w-0"
                  style={
                    active
                      ? {
                          borderColor: f.teamColour,
                          boxShadow: `0 0 20px -8px ${f.teamColour}`,
                          background: `linear-gradient(145deg, color-mix(in srgb, ${f.teamColour} 14%, #111b2e), #0d1626)`,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-md font-extrabold text-[11.5px] flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: f.teamColour, color: '#04101c' }}
                    >
                      {f.abbreviation}
                    </span>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="text-[12.5px] font-extrabold text-white uppercase truncate">
                        {f.teamName}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate mt-0.5">
                        {`@${f.username} `}
                        {f.isYou ? (
                          <span className="text-sky-400 font-bold">(YOU)</span>
                        ) : null}
                      </div>
                    </div>
                    {isLocked ? (
                      <span
                        className="material-symbols-outlined text-[14px] text-slate-400 shrink-0"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[9.5px] font-extrabold tracking-wider uppercase ${pillCls}`}
                    >
                      {pillLabel}
                    </span>
                  </div>

                  <div className="text-[10.5px] text-slate-300 tabular-nums space-y-0.5 border-t border-[#1e2d44] pt-1.5">
                    <div>{playersLine}</div>
                    <div>
                      Spent:{' '}
                      <strong className="text-amber-300 font-bold">
                        {`${formatMoneyCr(f.spentCrores)} Cr`}
                      </strong>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* RIGHT PANE: AUCTION INSIGHTS OR SELECTED TEAM PLAYING XI */}
        <main className="flex-1 min-w-0 min-h-0 p-3 flex flex-col gap-2.5 overflow-y-auto lg:overflow-hidden">
          {myFranchise && !myFranchise.hasMinimumPlayers ? (
            <div className="px-3 py-1.5 rounded-md bg-amber-500/10 border border-amber-400/40 text-amber-200 text-[11.5px] flex items-center gap-2 shrink-0">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                warning
              </span>
              <span>
                Your squad has <strong>{myFranchise.squadCount}/15</strong> players and has been{' '}
                <strong>disqualified</strong> from Playing XI selection and AI evaluation. You can still view insights and other locked teams.
              </span>
            </div>
          ) : null}

          {viewMode === 'INSIGHTS' ? (
            <div className="flex-1 min-h-0 flex flex-col gap-3 lg:overflow-y-auto pr-0.5">
              {noWinner ? (
                <div className="px-3.5 py-2 rounded-lg bg-rose-500/10 border border-rose-400/40 text-rose-200 text-[12px] flex items-center justify-between gap-3 shrink-0">
                  <span>
                    <strong>No Winner</strong> — No franchise reached 15 players.
                  </span>
                </div>
              ) : null}

              {/* TOP STATS STRIP */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
                <div className="xi-panel px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Players Sold
                  </span>
                  <span className="font-headline text-[24px] leading-none text-white tabular-nums">
                    {auctionInsights?.totalPlayersSold ?? 0}
                  </span>
                </div>
                <div className="xi-panel px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Total Purse Spent
                  </span>
                  <span className="font-headline text-[24px] leading-none text-amber-300 tabular-nums">
                    {`${formatMoneyCr(auctionInsights?.totalSpentCrores ?? 0)} Cr`}
                  </span>
                </div>
                <div className="xi-panel px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Average Price
                  </span>
                  <span className="font-headline text-[24px] leading-none text-sky-300 tabular-nums">
                    {`${formatMoneyCr(auctionInsights?.averagePriceCrores ?? 0)} Cr`}
                  </span>
                </div>
              </div>

              {/* HERO: OVERALL HIGHEST SOLD PLAYER */}
              {auctionInsights?.overallHighest ? (
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCard({
                      player: auctionInsights.overallHighest.player,
                      badge: 'TOP BUY',
                    })
                  }
                  className="text-left rounded-xl border-2 border-amber-400/60 bg-gradient-to-br from-[#172136] via-[#101827] to-[#1a160a] p-4 flex flex-col sm:flex-row items-center gap-4 hover:border-amber-300 transition-colors cursor-pointer shrink-0 shadow-[0_0_28px_-12px_rgba(251,191,36,0.4)]"
                >
                  <div className="fin-stage-bg w-28 h-28 sm:w-32 sm:h-32 rounded-xl overflow-hidden border border-amber-400/40 shrink-0 flex items-end justify-center">
                    <Portrait
                      player={auctionInsights.overallHighest.player}
                      className="w-full h-full object-contain object-bottom"
                    />
                  </div>
                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#1c1300] text-[10px] font-extrabold uppercase tracking-widest">
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        workspace_premium
                      </span>
                      Highest Sold Player
                    </span>
                    <h2 className="font-headline text-[28px] sm:text-[32px] uppercase tracking-wide text-white leading-none truncate">
                      {auctionInsights.overallHighest.player.fullName}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[12px] text-slate-300">
                      <span className="font-semibold text-slate-200">
                        {auctionInsights.overallHighest.player.primaryRoleLabel}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span>{auctionInsights.overallHighest.player.nationality}</span>
                      <span className="text-slate-600">·</span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-extrabold text-[#04101c]"
                        style={{
                          backgroundColor: auctionInsights.overallHighest.franchise.teamColour,
                        }}
                      >
                        {auctionInsights.overallHighest.franchise.abbreviation}
                      </span>
                      <span className="font-semibold text-white">
                        {auctionInsights.overallHighest.franchise.teamName}
                      </span>
                    </div>
                  </div>
                  <div className="text-center sm:text-right shrink-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-200/80">
                      Sold For
                    </div>
                    <div className="font-headline text-[34px] sm:text-[38px] text-amber-300 leading-none tabular-nums">
                      {`${formatMoneyCr(auctionInsights.overallHighest.purchasePriceCrores)} Cr`}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      {`Base: ${formatMoneyCr(auctionInsights.overallHighest.player.basePriceCrores)} Cr`}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="xi-panel p-6 text-center text-slate-400 text-[13px]">
                  No players were sold in this auction.
                </div>
              )}

              {/* 5 CATEGORY LEADERS */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h3 className="text-[11.5px] font-extrabold uppercase tracking-wider text-slate-300">
                    Top Buys by Category (All 5 Roles)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Click any franchise on the left to inspect their Playing XI
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {(auctionInsights?.byRole || []).map(({ role, label, leader }) => (
                    <div
                      key={role}
                      className="xi-panel p-3 flex items-center gap-3 min-w-0 hover:border-[#3d567a] transition-colors"
                    >
                      {leader ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedCard({
                              player: leader.player,
                              badge: label,
                            })
                          }
                          className="flex items-center gap-3 w-full text-left cursor-pointer min-w-0"
                        >
                          <div className="fin-stage-bg w-16 h-16 rounded-lg overflow-hidden border border-[#2a3a52] shrink-0 flex items-end justify-center">
                            <Portrait
                              player={leader.player}
                              className="w-full h-full object-contain object-bottom"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400 truncate">
                              {label}
                            </div>
                            <div className="text-[13.5px] font-extrabold text-white truncate">
                              {leader.player.fullName}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 min-w-0 text-[11px] text-slate-300">
                                <span
                                  className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold text-[#04101c] shrink-0"
                                  style={{ backgroundColor: leader.franchise.teamColour }}
                                >
                                  {leader.franchise.abbreviation}
                                </span>
                                <span className="truncate">{leader.player.natBadge}</span>
                              </span>
                              <span className="font-headline text-[19px] leading-none text-amber-300 tabular-nums shrink-0">
                                {`${formatMoneyCr(leader.purchasePriceCrores)} Cr`}
                              </span>
                            </div>
                          </div>
                        </button>
                      ) : (
                        <div className="py-2 text-[12px] text-slate-500">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            {label}
                          </div>
                          <div className="mt-1">No player sold</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              {selectedTeam ? (
            <section className="px-3.5 py-2 rounded-lg bg-[#111a2b] border border-[#223047] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-7 h-5 rounded text-[10px] font-extrabold flex items-center justify-center"
                  style={{ backgroundColor: selectedTeam.teamColour, color: '#04101c' }}
                >
                  {selectedTeam.abbreviation}
                </span>
                <h1 className="text-[13.5px] font-extrabold uppercase tracking-wide text-white">
                  {`${selectedTeam.teamName} — Playing XI`}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded text-[9.5px] font-extrabold uppercase ${
                    selectedTeam.status === 'LOCKED'
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                      : selectedTeam.status === 'INCOMPLETE'
                        ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                        : selectedTeam.status === 'FORFEITED'
                          ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                          : 'bg-sky-500/15 border border-sky-400/35 text-sky-300'
                  }`}
                >
                  {selectedTeam.status === 'INCOMPLETE' ? 'DISQUALIFIED' : selectedTeam.status}
                </span>
              </div>
              <div className="text-[11.5px] font-semibold text-slate-300 tabular-nums uppercase">
                {lockedXi ? (
                  <>
                    <span>{`${lockedXi.indCount} IND · ${lockedXi.osCount} OS`}</span>
                    <span className="mx-2 text-slate-600">|</span>
                  </>
                ) : null}
                <span>
                  Purse Left:{' '}
                  <strong className="text-amber-300">
                    {`${formatMoneyCr(selectedTeam.remainingPurseCrores)} Cr`}
                  </strong>
                </span>
              </div>
            </section>
          ) : null}

          {selectedTeam?.status === 'LOCKED' && lockedXi && captainSlot ? (
            <section className="flex-1 min-h-0 grid gap-3 lg:grid-cols-[270px_1fr] items-stretch overflow-hidden">
              {/* Left Big Captain Card */}
              <div className="relative pt-2.5 flex min-h-0">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCard({ player: captainSlot.player, badge: 'CAPTAIN' })
                  }
                  className="fin-captain-card w-full h-full flex flex-col overflow-hidden text-left cursor-pointer relative min-h-0"
                >
                  <div className="fin-stage-bg flex-1 min-h-0 flex items-end justify-center px-2 pt-5 overflow-hidden">
                    <Portrait
                      player={captainSlot.player}
                      className="w-full h-full max-h-full object-contain object-bottom drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]"
                    />
                  </div>
                  <div className="p-3 bg-[#0d1524] border-t border-amber-400/25 space-y-1.5 shrink-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-[16px] font-extrabold text-white uppercase leading-tight truncate">
                          {captainSlot.player.fullName}
                        </h2>
                        <p className="text-[10.5px] font-semibold text-slate-300 uppercase mt-0.5 tabular-nums">
                          {`${captainSlot.player.shortRole} · ${captainSlot.player.natBadge} · `}
                          <strong className="text-amber-300">
                            {`${formatMoneyCr(captainSlot.player.purchasePriceCrores)} Cr`}
                          </strong>
                        </p>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-[#1b2942] border border-[#344b72] text-[10.5px] font-extrabold text-slate-200 tabular-nums shrink-0">
                        {String(captainSlot.slotNumber).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="px-2 py-1 rounded bg-[#142033] border border-[#243248] text-[9.5px] font-bold text-slate-200 flex items-center justify-between uppercase">
                      <span>{`AGE: ${captainSlot.player.age ?? '-'}`}</span>
                      <span className="text-slate-600">|</span>
                      <span className="text-amber-300">{captainSlot.player.statusLabel}</span>
                      <span className="text-slate-600">|</span>
                      <span>{captainSlot.player.styleCode}</span>
                    </div>
                  </div>
                </button>
                <div className="absolute top-0 left-1/2 -translate-x-1/2 flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
                  <span className="px-3 py-0.5 rounded-full bg-amber-400 text-[#1c1300] text-[10px] font-extrabold uppercase tracking-wider shadow-lg">
                    ★ Captain
                  </span>
                  {captainSlot.isWicketkeeper ? (
                    <span className="px-2 py-0.5 rounded-full bg-orange-400 text-[#1c0c00] text-[10px] font-extrabold uppercase tracking-wider shadow-lg">
                      WK
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Right 5x2 Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 lg:grid-rows-2 gap-2.5 pt-2.5 min-h-0">
                {otherSlots.map((slot) => {
                  const p = slot.player;
                  const roleTitle = [
                    slot.isViceCaptain ? 'VICE-CAPTAIN' : null,
                    slot.isWicketkeeper ? 'WICKETKEEPER' : null,
                  ]
                    .filter(Boolean)
                    .join(' • ');
                  return (
                    <button
                      key={slot.slotNumber}
                      type="button"
                      onClick={() =>
                        setSelectedCard({
                          player: p,
                          badge: roleTitle || `SLOT ${String(slot.slotNumber).padStart(2, '0')}`,
                        })
                      }
                      className={`fin-mini-card flex flex-col text-left cursor-pointer min-h-0 overflow-hidden ${
                        slot.isViceCaptain
                          ? 'border-sky-400/50'
                          : slot.isWicketkeeper
                            ? 'border-orange-400/45'
                            : ''
                      }`}
                    >
                      <div className="fin-stage-bg flex-1 min-h-[120px] flex items-end justify-center relative overflow-hidden pt-2 px-1">
                        {/* Top-left: slot number */}
                        <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded bg-[#0c1626]/90 border border-[#2a3f5f] text-[9px] font-extrabold text-slate-200 tabular-nums">
                          {String(slot.slotNumber).padStart(2, '0')}
                        </span>
                        {/* Top-right: country badge ALWAYS visible */}
                        <span
                          className={`absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded text-[8.5px] font-extrabold ${
                            p.isIndian
                              ? 'bg-sky-500/25 text-sky-300 border border-sky-400/45'
                              : 'bg-amber-500/25 text-amber-300 border border-amber-400/45'
                          }`}
                        >
                          {p.natBadge}
                        </span>
                        {/* Bottom-left: dedicated distinct role badges (supports VC + WK together) */}
                        {slot.isViceCaptain || slot.isWicketkeeper ? (
                          <div className="absolute bottom-1.5 left-1.5 z-10 flex items-center gap-1">
                            {slot.isViceCaptain ? (
                              <span className="px-1.5 py-0.5 rounded bg-sky-400 text-[#04101c] text-[8.5px] font-extrabold tracking-wide shadow">
                                VC
                              </span>
                            ) : null}
                            {slot.isWicketkeeper ? (
                              <span className="px-1.5 py-0.5 rounded bg-orange-400 text-[#1c0c00] text-[8.5px] font-extrabold tracking-wide shadow">
                                WK
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        <Portrait
                          player={p}
                          className="w-full h-full max-h-full object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                        />
                      </div>
                      <div className="px-2 py-1.5 bg-[#131c2c] border-t border-[#203048] shrink-0">
                        <div className="text-[11px] font-extrabold text-white uppercase truncate leading-tight">
                          {p.fullName}
                        </div>
                        <div className="text-[9.5px] text-slate-300 uppercase tabular-nums truncate leading-tight mt-0.5">
                          {`${p.shortRole} · ${p.natBadge} · `}
                          <strong className="text-amber-300">
                            {`${formatMoneyCr(p.purchasePriceCrores)} Cr`}
                          </strong>
                        </div>
                        <div className="text-[8.5px] text-slate-400 uppercase truncate leading-tight mt-0.5">
                          {p.detailLine}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : noWinner ? (
            <section className="flex-1 min-h-0 xi-panel p-8 flex flex-col items-center justify-center text-center gap-3">
              <span className="material-symbols-outlined text-[48px] text-rose-400" aria-hidden="true">
                sentiment_dissatisfied
              </span>
              <h2 className="text-[22px] font-extrabold text-white uppercase tracking-wide">
                No Winner — No franchise reached 15 players
              </h2>
              <p className="text-[13.5px] text-slate-300 max-w-md leading-relaxed">
                Every franchise either finished with fewer than 15 players or forfeited before locking a Playing XI. Room results remain viewable for 30 minutes before automatic cleanup.
              </p>
              <button
                type="button"
                disabled={isLeaving}
                onClick={handleBackToDashboard}
                className="mt-2 px-5 py-2.5 rounded-lg bg-amber-400 text-[#1c1300] text-[12px] font-extrabold uppercase tracking-wider cursor-pointer hover:brightness-110"
              >
                {isLeaving ? 'Returning...' : 'Back to Dashboard'}
              </button>
            </section>
          ) : (
            <section className="flex-1 min-h-0 xi-panel p-8 flex flex-col items-center justify-center text-center gap-2.5">
              <span className="material-symbols-outlined text-[40px] text-slate-400" aria-hidden="true">
                {selectedTeam?.status === 'INCOMPLETE'
                  ? 'group_off'
                  : selectedTeam?.status === 'FORFEITED'
                    ? 'timer_off'
                    : 'lock'}
              </span>
              <h2 className="text-[19px] font-extrabold text-white uppercase">
                {selectedTeam?.status === 'INCOMPLETE'
                  ? `${selectedTeam.teamName} — Disqualified (${selectedTeam.squadCount}/15)`
                  : selectedTeam?.status === 'FORFEITED'
                    ? `${selectedTeam.teamName} — Forfeited (AFK)`
                    : `${selectedTeam?.teamName || 'Team'} — Still Selecting Playing XI`}
              </h2>
              <p className="text-[13px] text-slate-400 max-w-md">
                {selectedTeam?.status === 'INCOMPLETE'
                  ? 'This franchise finished the auction with fewer than 15 players and is disqualified from AI evaluation.'
                  : selectedTeam?.status === 'FORFEITED'
                    ? 'This franchise missed the 10-minute Playing XI selection deadline without a valid draft and was forfeited.'
                    : 'A team’s Playing XI stays hidden until they lock it in. Select another locked team on the left to view their squad.'}
              </p>
            </section>
          )}
            </>
          )}
        </main>
      </div>

      {/* FOOTER BAR */}
      <footer className="h-[50px] px-4 bg-[#0d1524] border-t border-[#1f2d43] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2 text-[12px] text-slate-300 truncate">
          {isEvaluating ? (
            <span className="celeb-spin inline-block w-3.5 h-3.5 rounded-full border-2 border-amber-300/30 border-t-amber-300 shrink-0" aria-hidden="true" />
          ) : (
            <span
              className={`material-symbols-outlined text-[16px] shrink-0 ${
                readyForEval ? 'text-emerald-400' : 'text-amber-300'
              }`}
              aria-hidden="true"
            >
              {readyForEval ? 'check' : 'hourglass_top'}
            </span>
          )}
          <span className="truncate">{footerMessage}</span>
        </div>

        {/* HOST ONLY */}
        {isHost ? (
          <button
            type="button"
            disabled={!stats.canBeginEvaluation || isBeginningEval || isEvaluating}
            onClick={handleBeginEvaluation}
            className="fin-eval-btn inline-flex items-center gap-1.5 px-4 py-1.5 text-[11.5px] font-extrabold tracking-wider uppercase cursor-pointer shrink-0"
          >
            {isBeginningEval || isEvaluating ? (
              <>
                <span className="celeb-spin inline-block w-3.5 h-3.5 rounded-full border-2 border-[#1c1300]/30 border-t-[#1c1300]" aria-hidden="true" />
                <span>Evaluating...</span>
              </>
            ) : (
              <>
                <span>Begin AI Evaluation</span>
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  arrow_forward
                </span>
              </>
            )}
          </button>
        ) : isEvaluating ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[11px] font-bold uppercase tracking-wider shrink-0">
            <span className="celeb-spin inline-block w-3 h-3 rounded-full border-2 border-amber-300/30 border-t-amber-300" aria-hidden="true" />
            Evaluating...
          </span>
        ) : null}
      </footer>

      <PlayerCardModal
        player={selectedCard?.player || null}
        badge={selectedCard?.badge}
        onClose={() => setSelectedCard(null)}
      />

      {isHost ? (
        <SquadHostControlsDrawer
          isOpen={hostOpen}
          onClose={() => setHostOpen(false)}
          room={room}
          franchises={franchises}
          stats={stats}
          onRefetch={refetch}
          onBeginEvaluation={handleBeginEvaluation}
          isBeginningEval={isBeginningEval || isEvaluating}
          onToast={showToast}
        />
      ) : null}

      <NewHostDialog
        open={Boolean(newHostModal)}
        roomName={room.roomName}
        roomCode={room.roomCode}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />

      {toast ? (
        <div className="fixed bottom-14 right-5 z-50 px-4 py-2 rounded-lg bg-[#152031] border border-amber-400/50 text-amber-200 text-[12px] font-medium shadow-2xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
