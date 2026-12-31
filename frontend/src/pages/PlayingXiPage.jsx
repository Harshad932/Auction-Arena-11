import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useGetSquadStateQuery,
  useLockPlayingXiMutation,
  useSavePlayingXiDraftMutation,
} from '../features/squad/squadApi';
import PlayerCardModal from '../features/squad/components/PlayerCardModal';
import SquadHostControlsDrawer from '../features/squad/components/SquadHostControlsDrawer';
import { Portrait, formatMoneyCr } from '../features/auction/components/AuctionVisuals';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';
import '../features/squad/squad.css';

const ROLE_COLUMNS = [
  { key: 'BATTER', label: 'BATTERS' },
  { key: 'WICKETKEEPER', label: 'WICKETKEEPERS' },
  { key: 'ALL_ROUNDER', label: 'ALL-ROUNDERS' },
  { key: 'FAST_BOWLER', label: 'FAST BOWLERS' },
  { key: 'SPINNER', label: 'SPINNERS' },
];

const EMPTY_SLOTS = () => Array(11).fill(null);

export default function PlayingXiPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const { data: squadRes, isLoading, error, refetch } = useGetSquadStateQuery(roomCode, {
    skip: !roomCode,
    pollingInterval: 5000,
  });
  const [lockPlayingXi, { isLoading: isLocking }] = useLockPlayingXiMutation();
  const [saveDraft] = useSavePlayingXiDraftMutation();

  const squadState = squadRes?.data || null;
  const room = squadState?.room || null;
  const myFranchise = squadState?.myFranchise || null;
  const mySquad = squadState?.mySquad || [];

  const [slots, setSlots] = useState(EMPTY_SLOTS);
  const [captainId, setCaptainId] = useState(null);
  const [viceCaptainId, setViceCaptainId] = useState(null);
  const [wicketkeeperId, setWicketkeeperId] = useState(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [xiSecondsLeft, setXiSecondsLeft] = useState(null);
  const [dragPayload, setDragPayload] = useState(null); // { source: 'squad' | 'slot', id, fromSlot }
  const [hoverSlot, setHoverSlot] = useState(null);
  const [selectedCardPlayer, setSelectedCardPlayer] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [hostOpen, setHostOpen] = useState(false);
  const [newHostModal, setNewHostModal] = useState(null);
  const [toast, setToast] = useState(null);
  const deadlineRefetchedRef = useRef(false);
  const toastTimerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const squadById = useMemo(
    () => new Map(mySquad.map((p) => [p.id, p])),
    [mySquad]
  );

  // Auto-redirect based on authoritative backend state
  useEffect(() => {
    if (!squadState || !room) return;
    if (room.status === 'EVALUATING') {
      const target =
        squadState.evaluation?.status === 'COMPLETED' ? 'evaluating' : 'finalized';
      navigate(`/rooms/${room.roomCode}/${target}`, { replace: true });
      return;
    }
    if (
      myFranchise &&
      (!myFranchise.hasMinimumPlayers || myFranchise.isXiLocked || myFranchise.isForfeited)
    ) {
      navigate(`/rooms/${room.roomCode}/finalized`, { replace: true });
    }
  }, [myFranchise, navigate, room, squadState]);

  // Hydrate saved draft once on initial load (even when server draft is null so later polls never overwrite edits!)
  useEffect(() => {
    if (draftHydrated || !squadState || !mySquad.length) return;
    const draft = squadState.myDraft;
    if (draft) {
      if (Array.isArray(draft.slots) && draft.slots.length > 0) {
        const padded = [...draft.slots.slice(0, 11)];
        while (padded.length < 11) padded.push(null);
        setSlots(padded.map((id) => (id && squadById.has(id) ? id : null)));
      }
      if (draft.captainSquadPlayerId && squadById.has(draft.captainSquadPlayerId)) {
        setCaptainId(draft.captainSquadPlayerId);
      }
      if (draft.viceCaptainSquadPlayerId && squadById.has(draft.viceCaptainSquadPlayerId)) {
        setViceCaptainId(draft.viceCaptainSquadPlayerId);
      }
      if (draft.wicketkeeperSquadPlayerId && squadById.has(draft.wicketkeeperSquadPlayerId)) {
        setWicketkeeperId(draft.wicketkeeperSquadPlayerId);
      }
    }
    setDraftHydrated(true);
  }, [draftHydrated, mySquad.length, squadById, squadState]);

  // Debounced auto-save draft so AFK players with valid drafts get auto-submitted on timeout
  useEffect(() => {
    if (!room?.roomCode || !myFranchise?.canSelectXi) return undefined;
    if (!slots.some(Boolean) && !captainId && !viceCaptainId && !wicketkeeperId) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      saveDraft({
        roomIdentifier: room.roomCode,
        slots,
        captainSquadPlayerId: captainId,
        viceCaptainSquadPlayerId: viceCaptainId,
        wicketkeeperSquadPlayerId: wicketkeeperId,
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [captainId, myFranchise?.canSelectXi, room?.roomCode, saveDraft, slots, viceCaptainId, wicketkeeperId]);

  // Live 10-minute Playing XI deadline countdown
  useEffect(() => {
    if (!room?.xiDeadlineAt) {
      setXiSecondsLeft(null);
      return undefined;
    }
    const offset = (squadState?.serverNow || Date.now()) - Date.now();
    const tick = () => {
      const rem = Math.max(0, Math.ceil((room.xiDeadlineAt - (Date.now() + offset)) / 1000));
      setXiSecondsLeft(rem);
      if (rem === 0 && !deadlineRefetchedRef.current) {
        deadlineRefetchedRef.current = true;
        refetch();
      } else if (rem > 0) {
        deadlineRefetchedRef.current = false;
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [refetch, room?.xiDeadlineAt, squadState?.serverNow]);

  useEffect(() => {
    const prev = document.title;
    document.title = room?.roomName
      ? `Auction Arena XI — Select XI (${room.roomName})`
      : 'Auction Arena XI — Select Playing XI';
    return () => {
      document.title = prev;
    };
  }, [room?.roomName]);

  // Socket room listeners
  useEffect(() => {
    if (!accessToken || !room?.roomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const join = () => sock.emit('room:join', room.roomCode);
    const onUpdated = () => refetch();
    const onEvalStarted = () => refetch();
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
    }, 2600);
  };

  const selectedIds = useMemo(() => new Set(slots.filter(Boolean)), [slots]);
  const selectedCount = selectedIds.size;
  const overseasCount = useMemo(
    () =>
      slots
        .filter(Boolean)
        .filter((id) => squadById.get(id)?.isOverseas)
        .length,
    [slots, squadById]
  );

  const canConfirm =
    selectedCount === 11 &&
    overseasCount <= 4 &&
    Boolean(captainId) &&
    Boolean(viceCaptainId) &&
    Boolean(wicketkeeperId) &&
    captainId !== viceCaptainId;

  const clearRoleIfRemoved = (removedId) => {
    if (captainId === removedId) setCaptainId(null);
    if (viceCaptainId === removedId) setViceCaptainId(null);
    if (wicketkeeperId === removedId) setWicketkeeperId(null);
  };

  const placeInSlot = (playerId, targetIndex) => {
    const player = squadById.get(playerId);
    if (!player) return;

    const existingIdx = slots.indexOf(playerId);
    if (existingIdx !== -1) {
      // Already in XI -> swap positions
      setSlots((prev) => {
        const next = [...prev];
        const displaced = next[targetIndex];
        next[targetIndex] = playerId;
        next[existingIdx] = displaced;
        return next;
      });
      return;
    }

    const displacedId = slots[targetIndex];
    const nextOverseas =
      overseasCount -
      (displacedId && squadById.get(displacedId)?.isOverseas ? 1 : 0) +
      (player.isOverseas ? 1 : 0);

    if (nextOverseas > 4) {
      showToast('Maximum 4 overseas players allowed in the Playing XI.');
      return;
    }

    setSlots((prev) => {
      const next = [...prev];
      next[targetIndex] = playerId;
      return next;
    });
    if (displacedId) clearRoleIfRemoved(displacedId);
  };

  const handleTogglePick = (playerId) => {
    const existingIdx = slots.indexOf(playerId);
    if (existingIdx !== -1) {
      setSlots((prev) => {
        const next = [...prev];
        next[existingIdx] = null;
        return next;
      });
      clearRoleIfRemoved(playerId);
      return;
    }

    const emptyIdx = slots.findIndex((x) => x === null);
    if (emptyIdx === -1) {
      showToast('All 11 slots are filled. Remove a player or drag to replace a slot.');
      return;
    }
    const player = squadById.get(playerId);
    if (player?.isOverseas && overseasCount >= 4) {
      showToast('Maximum 4 overseas players allowed in the Playing XI.');
      return;
    }
    setSlots((prev) => {
      const next = [...prev];
      next[emptyIdx] = playerId;
      return next;
    });
  };

  const removeFromSlot = (slotIdx) => {
    const removedId = slots[slotIdx];
    if (!removedId) return;
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
    clearRoleIfRemoved(removedId);
  };

  const moveSlot = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx > 10 || fromIdx === toIdx) return;
    setSlots((prev) => {
      const next = [...prev];
      const temp = next[fromIdx];
      next[fromIdx] = next[toIdx];
      next[toIdx] = temp;
      return next;
    });
  };

  const isEligibleWk = (player) =>
    player?.primaryRole === 'WICKETKEEPER' || player?.secondaryRole === 'WICKETKEEPER';

  const toggleRole = (role, playerId) => {
    if (role === 'C') {
      if (captainId === playerId) {
        setCaptainId(null);
      } else {
        setCaptainId(playerId);
        if (viceCaptainId === playerId) setViceCaptainId(null);
      }
    } else if (role === 'VC') {
      if (viceCaptainId === playerId) {
        setViceCaptainId(null);
      } else {
        setViceCaptainId(playerId);
        if (captainId === playerId) setCaptainId(null);
      }
    } else if (role === 'WK') {
      const player = squadById.get(playerId);
      if (!isEligibleWk(player)) {
        showToast('Only a Wicketkeeper can be assigned the WK role.');
        return;
      }
      setWicketkeeperId((prev) => (prev === playerId ? null : playerId));
    }
  };

  const handleReset = () => {
    const empty = EMPTY_SLOTS();
    setSlots(empty);
    setCaptainId(null);
    setViceCaptainId(null);
    setWicketkeeperId(null);
    if (room?.roomCode && myFranchise?.canSelectXi) {
      saveDraft({
        roomIdentifier: room.roomCode,
        slots: empty,
        captainSquadPlayerId: null,
        viceCaptainSquadPlayerId: null,
        wicketkeeperSquadPlayerId: null,
      }).catch(() => {});
    }
    showToast('Playing XI cleared.');
  };

  const handleDropOnSlot = (e, targetIdx) => {
    e.preventDefault();
    setHoverSlot(null);
    if (!dragPayload) return;
    if (dragPayload.source === 'slot') {
      moveSlot(dragPayload.fromSlot, targetIdx);
    } else {
      placeInSlot(dragPayload.id, targetIdx);
    }
    setDragPayload(null);
  };

  const handleConfirmLock = async () => {
    if (!canConfirm || isLocking) return;
    try {
      await lockPlayingXi({
        roomIdentifier: room.roomCode,
        slots,
        captainSquadPlayerId: captainId,
        viceCaptainSquadPlayerId: viceCaptainId,
        wicketkeeperSquadPlayerId: wicketkeeperId,
      }).unwrap();
      setShowConfirmModal(false);
      navigate(`/rooms/${room.roomCode}/finalized`, { replace: true });
    } catch (err) {
      setShowConfirmModal(false);
      showToast(err?.data?.message || 'Unable to lock Playing XI right now.');
    }
  };

  if (isLoading) {
    return (
      <div className="xi-shell items-center justify-center p-6">
        <p className="font-mono text-[13px] uppercase tracking-wider text-sky-400">
          Loading squad &amp; Playing XI builder...
        </p>
      </div>
    );
  }

  if (error || !squadState || !room) {
    return (
      <div className="xi-shell items-center justify-center p-6 gap-4 text-center">
        <h1 className="font-headline text-[28px] uppercase text-white">Squad Unavailable</h1>
        <p className="text-[14px] text-slate-300 max-w-md">
          {error?.data?.message || 'Could not load Playing XI selection for this room.'}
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

  const captainName = squadById.get(captainId)?.fullName || 'Not set';
  const vcName = squadById.get(viceCaptainId)?.fullName || 'Not set';
  const wkName = squadById.get(wicketkeeperId)?.fullName || 'Not set';

  return (
    <div className="xi-shell overflow-x-hidden">
      {/* TOP BAR */}
      <header className="min-h-[56px] px-4 py-2 bg-[#0d1524] border-b border-[#1f2d43] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI"
            className="w-8 h-8 rounded object-contain bg-[#09101c] border border-[#243248] p-0.5 shrink-0"
          />
          <span className="text-[13px] font-bold tracking-wide text-slate-100 whitespace-nowrap uppercase">
            {room.roomName} <span className="text-slate-500 mx-0.5">·</span> #{room.roomCode}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#2563eb] text-white text-[10px] font-bold tracking-wider uppercase whitespace-nowrap">
            Playing XI Selection
          </span>
          {xiSecondsLeft !== null ? (
            <span
              className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-bold tabular-nums whitespace-nowrap border ${
                xiSecondsLeft <= 60
                  ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
              }`}
              title="Playing XI auto-lock / forfeit deadline"
            >
              {`⏱ ${String(Math.floor(xiSecondsLeft / 60)).padStart(2, '0')}:${String(xiSecondsLeft % 60).padStart(2, '0')}`}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 px-3 py-1 rounded-lg bg-[#131d2f] border border-[#243248] shrink-0">
          <span
            className="w-7 h-5 rounded text-[10px] font-extrabold flex items-center justify-center tracking-tight"
            style={{
              backgroundColor: myFranchise?.teamColour || '#1d4ed8',
              color: '#04101c',
            }}
          >
            {myFranchise?.abbreviation || 'XI'}
          </span>
          <span className="text-[12.5px] font-bold text-white tracking-wide whitespace-nowrap uppercase">
            {myFranchise?.teamName}
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-semibold whitespace-nowrap tabular-nums">
            {`${myFranchise?.squadCount ?? 0} / 20 Squad`}
          </span>
          <span className="text-[11px] text-slate-300 whitespace-nowrap tabular-nums hidden sm:inline">
            Purse Remaining:{' '}
            <strong className="text-white font-semibold">
              {`${formatMoneyCr(myFranchise?.remainingPurseCrores ?? 0)} Cr`}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex flex-col items-center leading-tight">
            <span className={`text-[12px] font-extrabold tabular-nums ${selectedCount === 11 ? 'text-emerald-400' : 'text-amber-300'}`}>
              {`${selectedCount}/11`}
            </span>
            <span className="text-[8.5px] font-semibold tracking-wider text-slate-400 uppercase">Players</span>
          </div>
          <div className="flex flex-col items-center leading-tight">
            <span className={`text-[12px] font-extrabold tabular-nums ${overseasCount <= 4 ? 'text-sky-400' : 'text-rose-400'}`}>
              {`${overseasCount}/4`}
            </span>
            <span className="text-[8.5px] font-semibold tracking-wider text-slate-400 uppercase">Overseas</span>
          </div>
          <div className="hidden md:flex items-center gap-1.5">
            <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wide whitespace-nowrap ${captainId ? 'bg-emerald-600/90 text-white' : 'bg-[#1e293b] text-slate-400'}`}>
              {captainId ? 'C: SET ✓' : 'C: UNSET'}
            </span>
            <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wide whitespace-nowrap ${viceCaptainId ? 'bg-emerald-600/90 text-white' : 'bg-[#1e293b] text-slate-400'}`}>
              {viceCaptainId ? 'VC: SET ✓' : 'VC: UNSET'}
            </span>
            <span className={`px-2 py-1 rounded text-[10px] font-bold tracking-wide whitespace-nowrap ${wicketkeeperId ? 'bg-emerald-600/90 text-white' : 'bg-[#1e293b] text-slate-400'}`}>
              {wicketkeeperId ? 'WK: SET ✓' : 'WK: UNSET'}
            </span>
          </div>
          {room.isHost ? (
            <button
              type="button"
              onClick={() => setHostOpen((prev) => !prev)}
              className="px-2.5 py-1 rounded border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[10px] font-bold tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap"
            >
              ⚙ Host Controls
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 rounded border border-[#334155] bg-[#131d2f] hover:bg-[#1e293b] text-slate-200 text-[10px] font-bold tracking-wider uppercase cursor-pointer transition-colors"
          >
            Reset
          </button>
        </div>
      </header>

      {/* MAIN 2-COLUMN BODY */}
      <main className="flex-1 p-3.5 grid gap-3.5 items-start lg:grid-cols-[1fr_360px]">
        {/* LEFT: AVAILABLE SQUAD (5 ROLE COLUMNS) */}
        <section className="xi-panel p-3 flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <h1 className="text-[13px] font-extrabold tracking-wide text-slate-100 uppercase">
              {`Available Squad (${mySquad.length} Players)`}
            </h1>
            <span className="text-[11px] text-slate-400">
              Click a player for details · Drag or click <strong className="text-sky-400 font-semibold">+ PICK</strong> to add to XI
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5 items-start">
            {ROLE_COLUMNS.map((col) => {
              const colPlayers = mySquad.filter((p) => p.primaryRole === col.key);
              return (
                <div key={col.key} className="flex flex-col gap-2 min-w-0">
                  <div className="xi-col-header px-2.5 py-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-extrabold tracking-wider text-slate-200 uppercase">
                      {`${col.label} (${colPlayers.length})`}
                    </span>
                  </div>

                  {colPlayers.map((p) => {
                    const inXi = selectedIds.has(p.id);
                    const isDragging = dragPayload?.source === 'squad' && dragPayload?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          setDragPayload({ source: 'squad', id: p.id });
                        }}
                        onDragEnd={() => {
                          setDragPayload(null);
                          setHoverSlot(null);
                        }}
                        onClick={() => setSelectedCardPlayer(p)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedCardPlayer(p);
                          }
                        }}
                        className={`xi-player-card p-2 flex flex-col gap-1.5 cursor-pointer ${isDragging ? 'is-dragging' : ''}`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <div className="w-10 h-11 rounded-md bg-[#0b1626] border border-[#2a3f5f] overflow-hidden shrink-0">
                            <Portrait player={p} className="w-full h-full object-contain object-bottom" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1">
                              <strong className="text-[11.5px] font-bold text-white leading-tight truncate">
                                {p.fullName}
                              </strong>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[8.5px] font-extrabold shrink-0 ${
                                  p.isIndian
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                                }`}
                              >
                                {p.natBadge}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-slate-400 uppercase mt-0.5">
                              {`${p.shortRole} · ${p.styleCode}`}
                            </div>
                            <div className="text-[11px] font-bold text-white mt-0.5 tabular-nums">
                              {`${formatMoneyCr(p.purchasePriceCrores)} Cr`}
                            </div>
                          </div>
                        </div>

                        <div className="text-[9.5px] text-slate-400 truncate border-t border-[#1e2d44] pt-1">
                          {`${p.age ?? '-'} yrs · ${p.statusLabel} · ${p.countryAbbr}`}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePick(p.id);
                          }}
                          className={`w-full py-1 text-[10px] font-extrabold tracking-wider uppercase cursor-pointer ${
                            inXi ? 'xi-btn-in' : 'xi-btn-pick'
                          }`}
                        >
                          {inXi ? 'IN XI ✓' : '+ PICK'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT: TACTICAL PLAYING XI (11 SLOTS) */}
        <aside className="xi-panel p-3 flex flex-col gap-2.5 min-w-0">
          <div>
            <h2 className="text-[13px] font-extrabold tracking-wide text-slate-100 uppercase">
              Tactical Playing XI (11 Slots)
            </h2>
            <p className="text-[10.5px] text-slate-400 mt-0.5">
              Drag slots up/down to set order · Assign C, VC, WK
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            {slots.map((playerId, idx) => {
              const p = playerId ? squadById.get(playerId) : null;
              const isC = Boolean(p && captainId === p.id);
              const isVc = Boolean(p && viceCaptainId === p.id);
              const isWk = Boolean(p && wicketkeeperId === p.id);
              const isHover = hoverSlot === idx;

              return (
                <div
                  key={idx}
                  draggable={Boolean(p)}
                  onDragStart={(e) => {
                    if (!p) return;
                    e.dataTransfer.effectAllowed = 'move';
                    setDragPayload({ source: 'slot', id: p.id, fromSlot: idx });
                  }}
                  onDragEnd={() => {
                    setDragPayload(null);
                    setHoverSlot(null);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoverSlot(idx);
                  }}
                  onDragLeave={() => setHoverSlot((curr) => (curr === idx ? null : curr))}
                  onDrop={(e) => handleDropOnSlot(e, idx)}
                  className={`xi-slot-row px-2 py-1.5 flex items-center gap-2 min-h-[48px] ${
                    p ? '' : 'is-empty'
                  } ${isHover ? 'drag-over' : ''}`}
                >
                  <span
                    className="text-slate-500 text-[12px] font-mono cursor-grab select-none shrink-0"
                    title="Drag to reorder"
                  >
                    ⋮⋮
                  </span>
                  <span className="w-5 text-[11px] font-extrabold text-slate-400 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  {p ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedCardPlayer(p)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-8 h-9 rounded bg-[#0b1626] border border-[#2a3f5f] overflow-hidden shrink-0">
                          <Portrait player={p} className="w-full h-full object-contain object-bottom" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-white truncate leading-tight">
                            {p.fullName}
                          </div>
                          <div className="text-[9.5px] text-slate-400 tabular-nums">
                            {`${p.shortRole} · ${formatMoneyCr(p.purchasePriceCrores)} Cr`}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleRole('C', p.id)}
                          className={`xi-role-btn ${isC ? 'c-on' : ''}`}
                          title="Captain"
                        >
                          {isC ? '★ C' : 'C'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleRole('VC', p.id)}
                          className={`xi-role-btn ${isVc ? 'vc-on' : ''}`}
                          title="Vice-Captain"
                        >
                          VC
                        </button>
                        <button
                          type="button"
                          disabled={!isEligibleWk(p)}
                          onClick={() => toggleRole('WK', p.id)}
                          className={`xi-role-btn ${isWk ? 'wk-on' : ''} ${!isEligibleWk(p) ? 'opacity-35 cursor-not-allowed' : ''}`}
                          title={isEligibleWk(p) ? 'Wicketkeeper' : 'Only Wicketkeepers can be assigned WK'}
                        >
                          WK
                        </button>
                        <div className="flex flex-col leading-none">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSlot(idx, idx - 1)}
                            aria-label={`Move ${p.fullName} up`}
                            className="text-[9px] text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={idx === 10}
                            onClick={() => moveSlot(idx, idx + 1)}
                            aria-label={`Move ${p.fullName} down`}
                            className="text-[9px] text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            ▼
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromSlot(idx)}
                          aria-label={`Remove ${p.fullName}`}
                          className="text-slate-400 hover:text-rose-400 text-[12px] px-0.5 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </>
                  ) : (
                    <span className="text-[11px] text-slate-500 italic">
                      Drop player or click + PICK
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-1 flex flex-col gap-1.5">
            <button
              type="button"
              disabled={!canConfirm || isLocking}
              onClick={() => setShowConfirmModal(true)}
              className="xi-confirm-btn w-full py-2.5 text-[12px] font-extrabold tracking-wider uppercase cursor-pointer"
            >
              {isLocking ? 'Locking Playing XI...' : 'Confirm Playing XI'}
            </button>
            <div className="text-[10px] text-slate-400 text-center truncate">
              {`★ C: ${captainName}  |  ✦ VC: ${vcName}  |  🧤 WK: ${wkName}`}
            </div>
          </div>
        </aside>
      </main>

      {/* PLAYER CARD MODAL */}
      <PlayerCardModal
        player={selectedCardPlayer}
        onClose={() => setSelectedCardPlayer(null)}
      />

      {/* HOST-ONLY CONTROLS DRAWER */}
      {room.isHost ? (
        <SquadHostControlsDrawer
          isOpen={hostOpen}
          onClose={() => setHostOpen(false)}
          room={room}
          franchises={squadState?.franchises || []}
          stats={squadState?.stats || {}}
          onRefetch={refetch}
          onToast={showToast}
        />
      ) : null}

      {/* LOCK CONFIRMATION MODAL */}
      {showConfirmModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-[#101827] border border-[#2a3a52] p-5 shadow-2xl space-y-4">
            <h3 className="text-[16px] font-bold text-white uppercase">Lock Playing XI?</h3>
            <p className="text-[13px] text-slate-300 leading-relaxed">
              Once confirmed, your <strong className="text-white">{myFranchise?.teamName}</strong> Playing XI is permanently locked and cannot be changed.
            </p>
            <div className="rounded-lg bg-[#152031] border border-[#243248] p-3 text-[12px] text-slate-200 space-y-1">
              <div><strong className="text-amber-300">Captain:</strong> {captainName}</div>
              <div><strong className="text-sky-300">Vice-Captain:</strong> {vcName}</div>
              <div><strong className="text-orange-300">Wicketkeeper:</strong> {wkName}</div>
              <div><strong className="text-emerald-300">Overseas:</strong> {overseasCount}/4</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isLocking}
                onClick={() => setShowConfirmModal(false)}
                className="px-3.5 py-2 rounded-lg border border-[#334155] bg-[#152031] text-slate-200 text-[12px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLocking}
                onClick={handleConfirmLock}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#052e16] text-[12px] font-extrabold uppercase"
              >
                {isLocking ? 'Locking...' : 'Lock & View All XIs →'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <NewHostDialog
        open={Boolean(newHostModal)}
        roomName={room.roomName}
        roomCode={room.roomCode}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />

      {toast ? (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#1e293b] border border-amber-400/50 text-amber-200 text-[12px] font-medium shadow-xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
