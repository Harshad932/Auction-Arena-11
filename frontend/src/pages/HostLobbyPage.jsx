import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { auctionApi } from '../features/auction/auctionApi';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useAcceptJoinRequestMutation,
  useCloseRoomMutation,
  useGetCurrentRoomQuery,
  useGetRoomByIdQuery,
  useRejectJoinRequestMutation,
  useRemoveParticipantMutation,
  useStartAuctionMutation,
} from '../features/rooms/roomsApi';
import { ARENA_COLOR_LIST } from '../features/rooms/arenaLobbyData';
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

function getRequestInitials(fullName, username) {
  const source = (fullName || username || '').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || '??';
}

function mapParticipantsToSlots(participants = []) {
  return participants.map((participant, idx) => {
    const franchise = participant.franchise;
    const hex = franchise?.teamColour?.toUpperCase() || '';
    const colorKey = franchise?.colourKey || HEX_TO_KEY.get(hex) || null;
    return {
      id: idx + 1,
      userId: participant.userId,
      occupied: true,
      owner: `@${participant.username}`,
      fullName: participant.fullName || participant.username,
      team: franchise ? franchise.teamName : 'Setting up...',
      abbr: franchise ? franchise.abbreviation : '?',
      color: colorKey,
      role: participant.isHost ? 'HOST' : 'PLAYER',
      ready: Boolean(franchise && participant.ready),
    };
  });
}

function HostLobbyStatusCard({ title, message, actionLabel = 'Back to Dashboard', actionTo = '/dashboard' }) {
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

function HostLobbyPage() {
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

  const [acceptJoinRequest] = useAcceptJoinRequestMutation();
  const [rejectJoinRequest] = useRejectJoinRequestMutation();
  const [removeParticipant] = useRemoveParticipantMutation();
  const [closeRoom, { isLoading: isClosingRoom }] = useCloseRoomMutation();
  const [startAuction, { isLoading: isStartingAuction }] = useStartAuctionMutation();

  const room = roomCode
    ? roomByCodeResponse?.data?.room
    : currentRoomResponse?.data?.room;
  const isLoading = roomCode ? isLoadingByCode : isLoadingCurrent;
  const queryError = roomCode ? errorByCode : errorCurrent;

  const [activeIndex, setActiveIndex] = useState(0);
  const [removeTargetIdx, setRemoveTargetIdx] = useState(null);
  const [newHostModal, setNewHostModal] = useState(null);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const isCountingDownRef = useRef(false);

  const refetchRoom = roomCode ? refetchByCode : refetchCurrent;

  const beginStartCountdown = (targetRoomCode, seconds = 3, startsAt = null, serverNow = null) => {
    if (isCountingDownRef.current) return;
    isCountingDownRef.current = true;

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

  const slots = useMemo(
    () => mapParticipantsToSlots(room?.participants || []),
    [room?.participants]
  );
  const requests = room?.pendingJoinRequests || [];
  const totalCount = slots.length;
  const readyCount = slots.filter((slot) => slot.ready).length;
  const unreadyOwners = slots.filter((slot) => !slot.ready).map((slot) => slot.owner);
  const minParticipants = room?.minParticipants || 2;
  const canStart =
    (room?.status === 'WAITING' || room?.status === 'READY') &&
    totalCount >= minParticipants &&
    readyCount === totalCount;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = room?.roomName
      ? `Auction Arena XI — ${room.roomName}`
      : 'Auction Arena XI — Host Arena Lobby';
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
    const handleJoinRequest = (payload) => {
      refetchRoom();
      if (payload?.request?.username) {
        showToast(`NEW REQUEST FROM @${payload.request.username}`);
      }
    };
    const handleAuctionStarting = (payload) => {
      beginStartCountdown(
        payload?.roomCode || room.roomCode,
        payload?.countdownSeconds || 3,
        payload?.startsAt ?? null,
        payload?.serverNow ?? null
      );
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
    sock.on('room:joinRequest', handleJoinRequest);
    sock.on('room:auctionStarting', handleAuctionStarting);
    sock.on('room:hostTransferred', handleHostTransferred);

    return () => {
      sock.off('connect', joinChannel);
      sock.off('room:updated', handleUpdated);
      sock.off('room:joinRequest', handleJoinRequest);
      sock.off('room:auctionStarting', handleAuctionStarting);
      sock.off('room:hostTransferred', handleHostTransferred);
      sock.emit('room:leave', room.id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, currentUser?.id, room?.id, room?.roomCode, refetchRoom]);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
      window.clearInterval(countdownIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (removeTargetIdx !== null) setRemoveTargetIdx(null);
        if (showCloseModal) setShowCloseModal(false);
        return;
      }
      if (slots.length === 0) return;
      if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length);
      } else if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slots.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [removeTargetIdx, showCloseModal, slots.length]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  const getApiError = (err, fallback) =>
    err?.data?.error?.details?.[0]?.message || err?.data?.message || fallback;

  if (isLoading) {
    return (
      <HostLobbyStatusCard
        title="Loading Arena..."
        message="Syncing room details, players, and incoming requests."
      />
    );
  }

  if (queryError) {
    return (
      <HostLobbyStatusCard
        title="Room Unavailable"
        message={getApiError(queryError, 'Could not load this auction room.')}
      />
    );
  }

  if (!room) {
    return (
      <HostLobbyStatusCard
        title="No Active Room"
        message="Create a private auction room from your dashboard to open the Host Arena Lobby."
      />
    );
  }

  if (room.status === 'CLOSED' || room.status === 'COMPLETED' || room.status === 'CLEANUP') {
    return (
      <HostLobbyStatusCard
        title="Room Closed"
        message={`"${room.roomName}" (#${room.roomCode}) is no longer active.`}
      />
    );
  }

  if (room.role !== 'HOST') {
    return (
      <HostLobbyStatusCard
        title="Host Access Required"
        message="Only the room host can open the Host Arena Lobby controls."
      />
    );
  }

  const displayRoomCode = `#${room.roomCode}`;

  const handleCopyCode = async () => {
    const copied = await copyTextToClipboard(displayRoomCode);
    showToast(
      copied
        ? `COPIED TO CLIPBOARD · ${displayRoomCode}`
        : `COPY FAILED — COPY ${displayRoomCode} MANUALLY`
    );
  };

  const handleRequestAction = async (request, action) => {
    if (busyRequestId) return;
    setBusyRequestId(request.id);
    try {
      if (action === 'accept') {
        const result = await acceptJoinRequest({
          roomIdentifier: room.roomCode,
          requestId: request.id,
        }).unwrap();
        const nextLen = result?.data?.room?.participants?.length || slots.length + 1;
        setActiveIndex(Math.max(0, nextLen - 1));
        showToast(`ADMITTED @${request.username} TO SLOT #${nextLen}`);
      } else {
        await rejectJoinRequest({
          roomIdentifier: room.roomCode,
          requestId: request.id,
        }).unwrap();
        showToast(`DECLINED @${request.username}`);
      }
    } catch (err) {
      showToast(getApiError(err, 'Unable to process join request.'));
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (removeTargetIdx === null || !slots[removeTargetIdx] || isRemoving) {
      setRemoveTargetIdx(null);
      return;
    }
    const target = slots[removeTargetIdx];
    setIsRemoving(true);
    try {
      await removeParticipant({
        roomIdentifier: room.roomCode,
        participantUserId: target.userId,
      }).unwrap();
      setRemoveTargetIdx(null);
      showToast(`REMOVED ${target.owner} FROM ARENA`);
    } catch (err) {
      showToast(getApiError(err, 'Unable to remove participant.'));
    } finally {
      setIsRemoving(false);
    }
  };

  const handleConfirmCloseRoom = async () => {
    if (isClosingRoom) return;
    try {
      await closeRoom(room.roomCode).unwrap();
      setShowCloseModal(false);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setShowCloseModal(false);
      showToast(getApiError(err, 'Unable to close room right now.'));
    }
  };

  const handleStartAuction = async () => {
    if (!canStart || isStartingAuction || isCountingDownRef.current) return;
    try {
      const result = await startAuction(room.roomCode).unwrap();
      beginStartCountdown(
        result?.data?.room?.roomCode || room.roomCode,
        result?.data?.room?.countdownSeconds || 3,
        result?.data?.room?.startsAt ?? null,
        result?.data?.room?.serverNow ?? null
      );
    } catch (err) {
      showToast(getApiError(err, 'Unable to start the auction right now.'));
    }
  };

  const removeTarget = removeTargetIdx !== null ? slots[removeTargetIdx] : null;
  const startLabelText =
    room?.status === 'PAUSED'
      ? 'ROOM PAUSED • CANNOT START'
      : canStart
        ? `${readyCount}/${totalCount} LOCKED IN • ALL CHALLENGERS READY`
        : totalCount < minParticipants
          ? `${totalCount}/${minParticipants} MIN PLAYERS • WAITING FOR MORE`
          : `${readyCount}/${totalCount} LOCKED IN • WAITING FOR ${unreadyOwners.join(', ')}`;

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col relative overflow-x-clip bg-[#050912] text-[#F8FAFC] font-body">
      <ArenaBackdrop
        imageSrc="/images/arena_coliseum_stage.jpg"
        imageAlt="Futuristic obsidian cricket auction coliseum stage with volumetric cyan beams"
        scrimClass="coliseum-scrim"
        sparkStep={37}
      />

      <ArenaHudHeader
        roomName={room.roomName.toUpperCase()}
        hostUsername={`@${room.hostUsername}`}
        slots={slots}
        readyCount={readyCount}
        totalCount={totalCount}
        isHost
        disableExit={countdown !== null}
        onCloseRoom={() => setShowCloseModal(true)}
      />

      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-2.5 sm:py-3.5 gap-3">
        {/* Centerpiece: 3D Vertical Franchise Totem Carousel */}
        <ArenaTotemStage
          slots={slots}
          activeIndex={activeIndex}
          onSelectIndex={setActiveIndex}
          onPrev={() => setActiveIndex((prev) => (prev - 1 + slots.length) % slots.length)}
          onNext={() => setActiveIndex((prev) => (prev + 1) % slots.length)}
          showRemoveOnCenter
          onRequestRemove={setRemoveTargetIdx}
          ariaLabel="3D Franchise Arena Carousel"
        />

        {/* Bottom 3-Column Command Row: Party Keycard (Code Only) | Start Auction | Incoming Requests */}
        <section
          className="relative z-30 shrink-0 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr_1fr] gap-3.5 items-stretch"
          aria-label="Host Command Dock"
        >
          {/* Left: Party Keycard (Room Code Only) */}
          <div className="chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/35 p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#00D4FF] uppercase tracking-widest">
                PARTY KEYCARD
              </span>
              <span className="chamfer-sm inline-flex items-center gap-1 px-2 py-0.5 bg-[#111C33] border border-[#38BDF8]/30 text-[#CBD5E1] font-mono text-[11px]">
                <span className="material-symbols-outlined text-[13px] text-[#00D4FF]" aria-hidden="true">
                  lock
                </span>
                Host Approval
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 bg-[#050912]/90 border border-[#00D4FF]/25 px-3.5 py-3 chamfer-sm my-auto">
              <div>
                <span className="font-mono text-[11px] text-[#94A3B8] block">ARENA CODE</span>
                <span className="font-mono text-[26px] font-bold text-[#00D4FF] code-glow tabular-nums leading-none">
                  {displayRoomCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="chamfer-sm px-3 py-2 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[12px] uppercase inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  content_copy
                </span>
                COPY
              </button>
            </div>
          </div>

          {/* Center: Start Auction Dock (No Simulate All Ready Button) */}
          <div className="chamfer-lg bg-[#08101E]/92 backdrop-blur-md border border-[#00D4FF]/45 px-4 sm:px-5 py-3.5 sm:py-4 shadow-2xl flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#CBD5E1] uppercase tracking-wider truncate">
                {startLabelText}
              </span>
            </div>

            <div
              className="grid gap-2 my-auto"
              style={{ gridTemplateColumns: `repeat(${Math.max(totalCount, 1)}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: totalCount }, (_, i) => (
                <div
                  key={i}
                  className={
                    i < readyCount
                      ? 'h-2 bg-[#00E676] chamfer-sm'
                      : 'h-2 bg-[#1E293B] border border-[#00D4FF]/40 chamfer-sm'
                  }
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!canStart || isStartingAuction || countdown !== null}
              onClick={handleStartAuction}
              className={
                canStart
                  ? 'chamfer-md w-full py-3 px-6 btn-start-ready cursor-pointer font-headline text-[19px] uppercase tracking-widest inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60'
                  : 'chamfer-md w-full py-3 px-6 bg-[#141E33] border border-[#38BDF8]/25 text-[#94A3B8] cursor-not-allowed font-headline text-[19px] uppercase tracking-widest inline-flex items-center justify-center gap-2.5 transition-all'
              }
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {canStart ? 'gavel' : 'lock'}
              </span>
              <span>{isStartingAuction ? 'STARTING...' : 'START AUCTION'}</span>
            </button>
          </div>

          {/* Right: Incoming Requests */}
          <aside className="chamfer-lg bg-[#08101E]/90 backdrop-blur-md border border-[#00D4FF]/35 p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#38BDF8]/20">
              <span className="font-headline text-[15px] text-[#F8FAFC] uppercase tracking-wider">
                INCOMING REQUESTS
              </span>
              <span className="chamfer-sm px-2 py-0.5 bg-[#00D4FF]/15 border border-[#00D4FF]/45 text-[#00D4FF] font-mono text-[11px] tabular-nums">
                {requests.length} INCOMING
              </span>
            </div>

            {requests.length === 0 ? (
              <div className="py-5 text-center font-mono text-[12px] text-[#94A3B8]">
                NO PENDING REQUESTS
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[116px] overflow-y-auto pr-1">
                {requests.map((request) => {
                  const isBusy = busyRequestId === request.id;
                  return (
                    <div
                      key={request.id}
                      className="relative overflow-hidden bg-[#0B1528] border border-[#00D4FF]/30 chamfer-md px-3 py-1.5 flex items-center justify-between gap-2"
                    >
                      <div className="sonar-bar absolute left-0 top-0 bottom-0 w-1 bg-[#00D4FF]" />
                      <div className="flex items-center gap-2 min-w-0 pl-1.5">
                        <div className="w-7 h-7 hex-badge bg-[#162642] text-[#00D4FF] font-headline text-[12px] inline-flex items-center justify-center shrink-0">
                          {getRequestInitials(request.fullName, request.username)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-mono text-[12px] text-[#F8FAFC] truncate leading-tight">
                            @{request.username}
                          </p>
                          <p className="font-body text-[11px] text-[#CBD5E1] truncate leading-tight">
                            Via Code
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestAction(request, 'accept')}
                          className="chamfer-sm py-1 px-2.5 bg-[#00E676] text-[#041A14] hover:brightness-110 disabled:opacity-60 font-mono text-[11px] uppercase font-bold transition-all"
                        >
                          ACCEPT
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestAction(request, 'reject')}
                          className="chamfer-sm py-1 px-2.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/60 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white disabled:opacity-60 font-mono text-[11px] uppercase transition-all"
                        >
                          REJECT
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </section>
      </main>

      {/* Remove Participant Confirmation Modal */}
      {removeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isRemoving) setRemoveTargetIdx(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm chamfer-lg bg-[#08101E] border border-[#FF3B5C]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#FF3B5C]" aria-hidden="true">
                person_remove
              </span>
              <h2 id="remove-modal-title" className="font-headline text-[20px] text-[#F8FAFC] uppercase">
                REMOVE FRANCHISE?
              </h2>
            </div>
            <p className="font-body text-[15px] text-[#CBD5E1]">
              Remove {removeTarget.team} ({removeTarget.owner}) from the arena?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isRemoving}
                onClick={() => setRemoveTargetIdx(null)}
                className="chamfer-sm px-4 py-2 bg-[#141E33] border border-[#38BDF8]/30 text-[#F8FAFC] font-mono text-[12px] uppercase"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={isRemoving}
                onClick={handleConfirmRemove}
                className="chamfer-sm px-4 py-2 bg-[#FF3B5C] text-white font-mono text-[12px] uppercase hover:brightness-110 disabled:opacity-60"
              >
                {isRemoving ? 'REMOVING...' : 'REMOVE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Room Confirmation Modal */}
      {showCloseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isClosingRoom) setShowCloseModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm chamfer-lg bg-[#08101E] border border-[#FF3B5C]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#FF3B5C]" aria-hidden="true">
                power_settings_new
              </span>
              <h2 id="close-modal-title" className="font-headline text-[20px] text-[#F8FAFC] uppercase">
                CLOSE ROOM?
              </h2>
            </div>
            <p className="font-body text-[15px] text-[#CBD5E1]">
              Close &ldquo;{room.roomName}&rdquo; ({displayRoomCode})? All pending requests will be cancelled and seated players removed.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isClosingRoom}
                onClick={() => setShowCloseModal(false)}
                className="chamfer-sm px-4 py-2 bg-[#141E33] border border-[#38BDF8]/30 text-[#F8FAFC] font-mono text-[12px] uppercase"
              >
                CANCEL
              </button>
              <button
                type="button"
                disabled={isClosingRoom}
                onClick={handleConfirmCloseRoom}
                className="chamfer-sm px-4 py-2 bg-[#FF3B5C] text-white font-mono text-[12px] uppercase hover:brightness-110 disabled:opacity-60"
              >
                {isClosingRoom ? 'CLOSING...' : 'CLOSE ROOM'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback (top-right below Close Room button so it never covers Incoming Requests) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[72px] right-4 sm:right-6 z-50 pointer-events-none chamfer-sm px-4 py-2 bg-[#08101E]/95 backdrop-blur-md border border-[#00D4FF] text-[#F8FAFC] font-mono text-[12px] uppercase shadow-2xl max-w-[calc(100vw-2rem)] text-right whitespace-nowrap overflow-hidden text-ellipsis"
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

export default HostLobbyPage;
