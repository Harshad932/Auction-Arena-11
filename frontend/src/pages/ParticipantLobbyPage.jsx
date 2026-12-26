import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { auctionApi } from '../features/auction/auctionApi';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useGetCurrentRoomQuery,
  useGetRoomByIdQuery,
  useLeaveRoomMutation,
  useSaveParticipantFranchiseMutation,
  useSetParticipantReadyMutation,
} from '../features/rooms/roomsApi';
import { ARENA_COLORS, ARENA_COLOR_LIST } from '../features/rooms/arenaLobbyData';
import {
  ArenaBackdrop,
  ArenaHudHeader,
} from '../features/rooms/components/ArenaHudHeader';
import ArenaTotemStage from '../features/rooms/components/ArenaTotemStage';
import AuctionCountdownOverlay from '../features/rooms/components/AuctionCountdownOverlay';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';
import { copyTextToClipboard } from '../utils/clipboard';

const HEX_TO_KEY = new Map(
  ARENA_COLOR_LIST.map((colour) => [colour.hex.toUpperCase(), colour.key])
);

function generateAbbreviation(name) {
  const words = (name || '')
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((word) => word[0])
      .join('')
      .toUpperCase();
  }
  return words[0].slice(0, 3).toUpperCase();
}

function ParticipantStatusCard({ title, message, actionLabel = 'Back to Dashboard', actionTo = '/dashboard' }) {
  return (
    <div className="min-h-screen bg-[#050912] text-[#F8FAFC] flex items-center justify-center p-6">
      <div className="chamfer-lg bg-[#08101E] border border-[#00D4FF]/40 max-w-md w-full p-8 text-center space-y-4 shadow-2xl">
        <h1 className="font-headline text-[24px] uppercase tracking-wide">{title}</h1>
        <p className="font-body text-[15px] text-[#CBD5E1]">{message}</p>
        <Link
          to={actionTo}
          className="chamfer-sm inline-flex items-center gap-2 px-5 py-2.5 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[12px] uppercase"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_back
          </span>
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}

function ParticipantLobbyPage() {
  const { roomCode } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const {
    data: roomByCodeResponse,
    isLoading: isLoadingByCode,
    error: errorByCode,
    refetch: refetchByCode,
  } = useGetRoomByIdQuery(roomCode, { skip: !roomCode, pollingInterval: 5000 });

  const {
    data: currentRoomResponse,
    isLoading: isLoadingCurrent,
    error: errorCurrent,
    refetch: refetchCurrent,
  } = useGetCurrentRoomQuery(undefined, { skip: Boolean(roomCode), pollingInterval: 5000 });

  const [saveFranchise, { isLoading: isSavingFranchise }] = useSaveParticipantFranchiseMutation();
  const [setReady, { isLoading: isSettingReady }] = useSetParticipantReadyMutation();
  const [leaveRoom, { isLoading: isLeaving }] = useLeaveRoomMutation();

  const room = roomCode
    ? roomByCodeResponse?.data?.room
    : currentRoomResponse?.data?.room;
  const isLoading = roomCode ? isLoadingByCode : isLoadingCurrent;
  const queryError = roomCode ? errorByCode : errorCurrent;
  const refetchRoom = roomCode ? refetchByCode : refetchCurrent;

  const ownParticipant = useMemo(() => {
    if (!room?.participants || !currentUser?.id) return null;
    return room.participants.find((p) => p.userId === currentUser.id) || null;
  }, [currentUser?.id, room?.participants]);

  const takenColorKeys = useMemo(() => {
    const taken = new Set();
    (room?.participants || []).forEach((p) => {
      if (p.userId === currentUser?.id) return;
      const hex = p.franchise?.teamColour?.toUpperCase() || '';
      const key = p.franchise?.colourKey || HEX_TO_KEY.get(hex);
      if (key) taken.add(key);
    });
    return taken;
  }, [currentUser?.id, room?.participants]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [teamName, setTeamName] = useState('');
  const [teamAbbr, setTeamAbbr] = useState('');
  const [abbrEdited, setAbbrEdited] = useState(false);
  const [selectedColor, setSelectedColor] = useState('emerald');
  const [didHydrateOwn, setDidHydrateOwn] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [toast, setToast] = useState(null);
  const [newHostModal, setNewHostModal] = useState(null);
  const toastTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const isCountingDownRef = useRef(false);

  const isStarting = countdown !== null;
  const isReady = Boolean(ownParticipant?.franchise && ownParticipant?.ready);

  // Hydrate form from persisted own franchise once loaded.
  useEffect(() => {
    if (!ownParticipant || didHydrateOwn) return;
    if (ownParticipant.franchise) {
      setTeamName(ownParticipant.franchise.teamName);
      setTeamAbbr(ownParticipant.franchise.abbreviation);
      setAbbrEdited(true);
      const hex = ownParticipant.franchise.teamColour?.toUpperCase() || '';
      const key = ownParticipant.franchise.colourKey || HEX_TO_KEY.get(hex);
      if (key) setSelectedColor(key);
    } else {
      const firstOpen = ARENA_COLOR_LIST.find((c) => !takenColorKeys.has(c.key));
      if (firstOpen) setSelectedColor(firstOpen.key);
    }
    const ownIdx = (room?.participants || []).findIndex((p) => p.userId === currentUser?.id);
    if (ownIdx >= 0) setActiveIndex(ownIdx);
    setDidHydrateOwn(true);
  }, [currentUser?.id, didHydrateOwn, ownParticipant, room?.participants, takenColorKeys]);

  // If another player claims our currently selected (unlocked) colour, auto-switch to the next open colour.
  useEffect(() => {
    if (isReady || !takenColorKeys.has(selectedColor)) return;
    const nextOpen = ARENA_COLOR_LIST.find((c) => !takenColorKeys.has(c.key));
    if (nextOpen) setSelectedColor(nextOpen.key);
  }, [isReady, selectedColor, takenColorKeys]);

  const slots = useMemo(() => {
    return (room?.participants || []).map((p, idx) => {
      const isYou = p.userId === currentUser?.id;
      if (isYou && !isReady) {
        const previewColor = takenColorKeys.has(selectedColor) ? null : selectedColor;
        return {
          id: idx + 1,
          userId: p.userId,
          occupied: true,
          owner: `@${p.username}`,
          team: teamName.trim() || p.franchise?.teamName || 'Setting up...',
          abbr: (teamAbbr.trim() || p.franchise?.abbreviation || '?').toUpperCase(),
          color: previewColor,
          role: 'YOU',
          ready: false,
        };
      }
      const hex = p.franchise?.teamColour?.toUpperCase() || '';
      const colorKey = p.franchise?.colourKey || HEX_TO_KEY.get(hex) || null;
      return {
        id: idx + 1,
        userId: p.userId,
        occupied: true,
        owner: `@${p.username}`,
        team: p.franchise ? p.franchise.teamName : 'Setting up...',
        abbr: p.franchise ? p.franchise.abbreviation : '?',
        color: colorKey,
        role: isYou ? 'YOU' : p.isHost ? 'HOST' : 'PLAYER',
        ready: Boolean(p.franchise && p.ready),
      };
    });
  }, [currentUser?.id, isReady, room?.participants, selectedColor, takenColorKeys, teamAbbr, teamName]);

  const totalCount = slots.length;
  const readyCount = slots.filter((slot) => slot.ready).length;
  const selectedColorMeta = ARENA_COLORS[selectedColor] || ARENA_COLORS.emerald;

  const beginStartCountdown = (targetRoomCode, seconds = 3, startsAt = null, serverNow = null) => {
    if (isCountingDownRef.current) return;
    isCountingDownRef.current = true;
    setShowLeaveModal(false);

    // Preload route chunk, arena backdrop, and initial auction state during the 3s countdown
    import('./AuctionStartedPage').catch(() => {});
    dispatch(auctionApi.util.prefetch('getAuctionState', targetRoomCode, { force: true }));
    const bgImg = new Image();
    bgImg.src = '/images/arena/stadium.webp';

    const maxDurationMs = Math.max(1000, Number(seconds || 3) * 1000);
    const hasServerClock = Number.isFinite(startsAt) && Number.isFinite(serverNow);
    const remainingFromClock = hasServerClock
      ? startsAt - serverNow
      : Number.isFinite(startsAt) && startsAt > Date.now()
        ? startsAt - Date.now()
        : maxDurationMs;
    const clampedRemainingMs = Math.max(0, Math.min(remainingFromClock, maxDurationMs));
    const targetMs = Date.now() + clampedRemainingMs;
    const tick = () => {
      const remainingMs = targetMs - Date.now();
      if (remainingMs <= 0) {
        window.clearInterval(countdownIntervalRef.current);
        navigate(`/rooms/${targetRoomCode}/auction`, { replace: true });
        return;
      }
      setCountdown(Math.ceil(remainingMs / 1000));
    };

    tick();
    window.clearInterval(countdownIntervalRef.current);
    countdownIntervalRef.current = window.setInterval(tick, 200);
  };

  useEffect(() => {
    const previousTitle = document.title;
    document.title = room?.roomName
      ? `Auction Arena XI — ${room.roomName}`
      : 'Auction Arena XI — Participant Arena Lobby';
    return () => {
      document.title = previousTitle;
    };
  }, [room?.roomName]);

  useEffect(() => {
    if (slots.length > 0 && activeIndex >= slots.length) {
      setActiveIndex(Math.max(0, slots.length - 1));
    }
  }, [activeIndex, slots.length]);

  useEffect(() => {
    if (!room?.roomCode || isCountingDownRef.current) return;
    if (room.status === 'LIVE' || room.status === 'PAUSED') {
      navigate(`/rooms/${room.roomCode}/auction`, { replace: true });
    } else if (room.status === 'COMPLETED') {
      navigate(`/rooms/${room.roomCode}/playing-xi`, { replace: true });
    } else if (room.status === 'EVALUATING') {
      navigate(`/rooms/${room.roomCode}/evaluating`, { replace: true });
    }
  }, [navigate, room?.roomCode, room?.status]);

  useEffect(() => {
    if (!accessToken || !room?.roomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const joinChannel = () => {
      sock.emit('room:join', room.roomCode);
    };
    const handleUpdated = () => {
      refetchRoom();
    };
    const handleAuctionStarting = (payload) => {
      beginStartCountdown(
        payload?.roomCode || room.roomCode,
        payload?.countdownSeconds || 3,
        payload?.startsAt ?? null,
        payload?.serverNow ?? null
      );
    };
    const handleRemoved = () => {
      navigate('/dashboard', { replace: true });
    };
    const handleClosed = () => {
      navigate('/dashboard', { replace: true });
    };
    const handleHostTransferred = (payload) => {
      if (currentUser?.id && payload?.newHostUserId === currentUser.id) {
        setNewHostModal({ reason: payload.reason || 'HOST_LEFT' });
      } else if (payload?.newHostUsername) {
        showToast(`@${payload.newHostUsername} is now the room host.`);
      }
      refetchRoom();
    };

    if (sock.connected) {
      joinChannel();
    }
    sock.on('connect', joinChannel);
    sock.on('room:updated', handleUpdated);
    sock.on('room:auctionStarting', handleAuctionStarting);
    sock.on('room:participantRemoved', handleRemoved);
    sock.on('room:closed', handleClosed);
    sock.on('room:hostTransferred', handleHostTransferred);

    return () => {
      sock.off('connect', joinChannel);
      sock.off('room:updated', handleUpdated);
      sock.off('room:auctionStarting', handleAuctionStarting);
      sock.off('room:participantRemoved', handleRemoved);
      sock.off('room:closed', handleClosed);
      sock.off('room:hostTransferred', handleHostTransferred);
      sock.emit('room:leave', room.id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, currentUser?.id, room?.id, room?.roomCode, refetchRoom, navigate]);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
      window.clearInterval(countdownIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && showLeaveModal) {
        setShowLeaveModal(false);
        return;
      }
      if (event.target.tagName === 'INPUT' || slots.length === 0) return;
      if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length);
      } else if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slots.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLeaveModal, slots.length]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const getApiError = (err, fallback) =>
    err?.data?.error?.details?.[0]?.message || err?.data?.message || fallback;

  if (isLoading) {
    return (
      <ParticipantStatusCard
        title="Loading Arena..."
        message="Syncing room details, players, and available team colours."
      />
    );
  }

  if (queryError) {
    return (
      <ParticipantStatusCard
        title="Room Unavailable"
        message={getApiError(queryError, 'Could not load this auction room.')}
      />
    );
  }

  if (!room) {
    return (
      <ParticipantStatusCard
        title="No Active Room"
        message="Enter a room code on your dashboard to request entry into a private auction room."
      />
    );
  }

  if (room.status === 'CLOSED' || room.status === 'COMPLETED' || room.status === 'CLEANUP') {
    return (
      <ParticipantStatusCard
        title="Room Closed"
        message={`"${room.roomName}" (#${room.roomCode}) is no longer active.`}
      />
    );
  }

  if (room.role === 'HOST') {
    return (
      <ParticipantStatusCard
        title="You Are the Host"
        message="Open the Host Arena Lobby to manage requests and start the auction."
        actionLabel="Go to Host Lobby"
        actionTo={`/rooms/${room.roomCode}`}
      />
    );
  }

  const displayRoomCode = `#${room.roomCode}`;
  const isBusy = isSavingFranchise || isSettingReady || isStarting;

  const focusOwnSlot = () => {
    const idx = slots.findIndex((s) => s.userId === currentUser?.id);
    if (idx >= 0) setActiveIndex(idx);
  };

  const handleCopyCode = async () => {
    const copied = await copyTextToClipboard(displayRoomCode);
    showToast(
      copied
        ? `COPIED TO CLIPBOARD · ${displayRoomCode}`
        : `COPY FAILED — COPY ${displayRoomCode} MANUALLY`
    );
  };

  const handleSelectColor = (colorKey) => {
    if (isReady || isStarting || takenColorKeys.has(colorKey)) return;
    setSelectedColor(colorKey);
    focusOwnSlot();
  };

  const handleNameChange = (event) => {
    const val = event.target.value;
    setTeamName(val);
    if (!abbrEdited) {
      setTeamAbbr(generateAbbreviation(val));
    }
    focusOwnSlot();
  };

  const handleAbbrChange = (event) => {
    const val = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    setTeamAbbr(val);
    setAbbrEdited(val.length > 0);
    focusOwnSlot();
  };

  const handleToggleReady = async () => {
    if (isBusy) return;

    if (isReady) {
      try {
        await setReady({ roomIdentifier: room.roomCode, ready: false }).unwrap();
        showToast('UNLOCKED — YOU CAN EDIT YOUR FRANCHISE');
      } catch (err) {
        showToast(getApiError(err, 'Unable to update ready status.'));
      }
      return;
    }

    const trimmedName = teamName.trim();
    const trimmedAbbr = teamAbbr.trim().toUpperCase();
    if (trimmedName.length < 2) {
      showToast('ENTER A FRANCHISE NAME (MIN 2 CHARACTERS)');
      return;
    }
    if (!/^[A-Z0-9]{2,4}$/.test(trimmedAbbr)) {
      showToast('ABBREVIATION MUST BE 2 TO 4 LETTERS/NUMBERS');
      return;
    }
    if (takenColorKeys.has(selectedColor)) {
      showToast('COLOUR ALREADY TAKEN — CHOOSE ANOTHER');
      return;
    }

    try {
      await saveFranchise({
        roomIdentifier: room.roomCode,
        teamName: trimmedName,
        abbreviation: trimmedAbbr,
        teamColour: selectedColorMeta.hex,
        ready: true,
      }).unwrap();
      focusOwnSlot();
      showToast(`${trimmedName} (${trimmedAbbr}) LOCKED IN READY`);
    } catch (err) {
      showToast(getApiError(err, 'Unable to lock franchise right now.'));
    }
  };

  const handleConfirmLeave = async () => {
    if (isLeaving || isStarting) return;
    try {
      await leaveRoom(room.roomCode).unwrap();
      setShowLeaveModal(false);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setShowLeaveModal(false);
      showToast(getApiError(err, 'Unable to leave room right now.'));
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col relative overflow-x-clip bg-[#050912] text-[#F8FAFC] font-body">
      <ArenaBackdrop
        imageSrc="/images/arena_walkout_tunnel.jpg"
        imageAlt="Floodlit stadium walkout tunnel opening onto glowing night pitch"
        scrimClass="arena-tunnel-scrim"
        sparkStep={41}
      />

      <ArenaHudHeader
        roomName={room.roomName.toUpperCase()}
        hostUsername={`@${room.hostUsername}`}
        slots={slots}
        readyCount={readyCount}
        totalCount={totalCount}
        isHost={false}
        disableExit={isStarting}
        onLeaveRoom={() => setShowLeaveModal(true)}
      />

      <main className="relative z-10 flex-1 min-h-0 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 flex flex-col justify-center">
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-center">
          {/* Left/Center (8 cols): 3D Walkout Carousel + Waiting Radar Beacon */}
          <div className="lg:col-span-8 h-full min-h-0 flex flex-col items-center justify-center gap-2.5">
            <ArenaTotemStage
              slots={slots}
              activeIndex={activeIndex}
              onSelectIndex={setActiveIndex}
              onPrev={() => setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length)}
              onNext={() => setActiveIndex((prev) => (prev + 1) % slots.length)}
              compact
              ariaLabel="3D Franchise Walkout Carousel"
            />

            {/* Waiting for Host Radar Beacon */}
            <div className="shrink-0 chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/40 px-5 py-2.5 flex items-center gap-3.5 shadow-2xl">
              <div className="relative radar-wave w-8 h-8 rounded-full bg-[#00D4FF]/15 border border-[#00D4FF] text-[#00D4FF] inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  radar
                </span>
              </div>
              <div>
                <p className="font-headline text-[16px] text-[#F8FAFC] uppercase tracking-wider leading-tight">
                  {isStarting ? 'AUCTION STARTING...' : 'WAITING FOR HOST TO START'}
                </p>
                <p className="font-mono text-[11px] text-[#00D4FF] tabular-nums">
                  {readyCount}/{totalCount} Franchises Ready
                </p>
              </div>
            </div>
          </div>

          {/* Right (4 cols): Compact Party Keycard (Code Only) + Franchise & 10-Colour Lock Dock */}
          <div className="lg:col-span-4 flex flex-col justify-center gap-2.5">
            <div className="w-full chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/40 p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest">
                  PARTY KEYCARD
                </span>
                <span className="font-mono text-[11px] text-[#CBD5E1]">Host Approval</span>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#050912]/90 border border-[#00D4FF]/25 px-3 py-1.5 chamfer-sm">
                <span className="font-mono text-[16px] font-bold text-[#00D4FF] tabular-nums shrink-0">
                  {displayRoomCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="chamfer-sm px-2.5 py-1 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[11px] uppercase whitespace-nowrap"
                >
                  COPY CODE
                </button>
              </div>
            </div>

            <aside className="w-full chamfer-lg bg-[#08101E]/92 backdrop-blur-md border border-[#00D4FF]/40 p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#38BDF8]/20">
                <div>
                  <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest block leading-tight">
                    FRANCHISE LOCK
                  </span>
                  <h1 className="font-headline text-[18px] text-[#F8FAFC] uppercase leading-tight">
                    CHOOSE YOUR IDENTITY
                  </h1>
                </div>
                <span className="chamfer-sm px-2 py-0.5 bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] font-mono text-[11px]">
                  @{currentUser?.username || 'player'}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-8">
                  <label
                    htmlFor="team-name-input"
                    className="block font-mono text-[11px] text-[#CBD5E1] uppercase mb-1"
                  >
                    Franchise Name
                  </label>
                  <input
                    id="team-name-input"
                    type="text"
                    value={teamName}
                    onChange={handleNameChange}
                    disabled={isReady || isStarting}
                    maxLength={40}
                    placeholder="e.g. Royal Strikers"
                    className="arena-input chamfer-sm w-full px-2.5 py-1.5 border font-body text-[14px] disabled:opacity-60"
                  />
                </div>
                <div className="col-span-4">
                  <label
                    htmlFor="team-abbr-input"
                    className="block font-mono text-[11px] text-[#CBD5E1] uppercase mb-1"
                  >
                    Abbr
                  </label>
                  <input
                    id="team-abbr-input"
                    type="text"
                    value={teamAbbr}
                    onChange={handleAbbrChange}
                    disabled={isReady || isStarting}
                    maxLength={4}
                    placeholder="RS"
                    className="arena-input chamfer-sm w-full px-2 py-1.5 border font-mono text-[14px] uppercase text-center disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#CBD5E1] uppercase">Team Colour</span>
                  <span
                    className="font-mono text-[11px]"
                    style={{ color: selectedColorMeta.hex }}
                  >
                    {selectedColorMeta.name}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {ARENA_COLOR_LIST.map((colour) => {
                    const isTaken = takenColorKeys.has(colour.key);
                    const isSelected = !isTaken && selectedColor === colour.key;

                    if (isTaken) {
                      return (
                        <button
                          key={colour.key}
                          type="button"
                          disabled
                          className="chamfer-sm locked-shutter px-2 py-1.5 bg-[#050912]/80 border border-[#38BDF8]/15 opacity-55 cursor-not-allowed flex items-center justify-between gap-1 text-left"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: colour.hex }}
                            />
                            <span className="font-body text-[11px] text-[#94A3B8] truncate">
                              {colour.name}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-[#94A3B8] shrink-0">
                            TAKEN
                          </span>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={colour.key}
                        type="button"
                        disabled={isReady || isStarting}
                        onClick={() => handleSelectColor(colour.key)}
                        className={`chamfer-sm px-2 py-1.5 flex items-center gap-1.5 text-left transition-all ${
                          isSelected
                            ? 'bg-[#0D1A2E] border-2 border-[#00D4FF]'
                            : 'bg-[#050912] border border-[#38BDF8]/25 hover:border-[#00D4FF]'
                        } disabled:cursor-not-allowed disabled:opacity-65`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: colour.hex }}
                        />
                        <span className="font-body text-[11px] text-[#F8FAFC] truncate">
                          {colour.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="font-body text-[11px] text-[#94A3B8] leading-tight">
                No time limit — first to lock claims the colour.
              </p>

              <button
                type="button"
                disabled={isBusy}
                onClick={handleToggleReady}
                className={
                  isReady
                    ? 'chamfer-md w-full py-2.5 px-4 bg-[#00E676] text-[#041A14] hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed font-headline text-[16px] uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-all'
                    : 'chamfer-md w-full py-2.5 px-4 bg-[#00D4FF] text-[#050912] hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed font-headline text-[16px] uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-all'
                }
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  {isReady ? 'lock' : 'verified'}
                </span>
                <span>
                  {isStarting
                    ? 'STARTING...'
                    : isReady
                      ? 'READY — LOCKED IN'
                      : isSavingFranchise
                        ? 'LOCKING...'
                        : 'LOCK IN & READY UP'}
                </span>
              </button>
            </aside>
          </div>
        </div>
      </main>

      {/* Leave Room Confirmation Modal */}
      {showLeaveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isLeaving) setShowLeaveModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm chamfer-lg bg-[#08101E] border border-[#FF3B5C]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#FF3B5C]" aria-hidden="true">
                logout
              </span>
              <h2 id="leave-modal-title" className="font-headline text-[20px] text-[#F8FAFC] uppercase">
                LEAVE ROOM?
              </h2>
            </div>
            <p className="font-body text-[15px] text-[#CBD5E1]">
              Leave &ldquo;{room.roomName}&rdquo; ({displayRoomCode})? Your franchise name and colour will be released.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => setShowLeaveModal(false)}
                className="chamfer-sm px-4 py-2 bg-[#141E33] border border-[#38BDF8]/30 text-[#F8FAFC] font-mono text-[12px] uppercase"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={isLeaving}
                onClick={handleConfirmLeave}
                className="chamfer-sm px-4 py-2 bg-[#FF3B5C] text-white font-mono text-[12px] uppercase hover:brightness-110 disabled:opacity-60"
              >
                {isLeaving ? 'LEAVING...' : 'LEAVE ROOM'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 chamfer-sm px-4 py-2.5 bg-[#08101E] border border-[#00D4FF] text-[#F8FAFC] font-mono text-[12px] uppercase shadow-2xl"
        >
          {toast}
        </div>
      )}

      <AuctionCountdownOverlay seconds={countdown} />
      <NewHostDialog
        isOpen={Boolean(newHostModal)}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />
    </div>
  );
}

export default ParticipantLobbyPage;
