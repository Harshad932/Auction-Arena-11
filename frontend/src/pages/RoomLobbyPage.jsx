import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { selectCurrentUser } from '../features/auth/authSlice';
import {
  ROOM_ROLES,
  getReadinessStats,
  resolveLobbyRole,
} from '../features/rooms/roomConstants';
import {
  IS_TEMPORARY_STATIC_DATA,
  STATIC_PREVIEW_ROLE,
  buildTemporaryLobbyRoom,
} from '../features/rooms/tempLobbyData';
import HostJoinRequestsPanel from '../features/rooms/components/HostJoinRequestsPanel';
import HostLaunchBar from '../features/rooms/components/HostLaunchBar';
import LobbyHeader from '../features/rooms/components/LobbyHeader';
import LobbyInviteCard from '../features/rooms/components/LobbyInviteCard';
import LobbyRosterGrid from '../features/rooms/components/LobbyRosterGrid';
import LobbyRulesStrip from '../features/rooms/components/LobbyRulesStrip';
import LobbyStatusState from '../features/rooms/components/LobbyStatusState';
import ParticipantFranchiseSetup from '../features/rooms/components/ParticipantFranchiseSetup';
import ParticipantWaitingBar from '../features/rooms/components/ParticipantWaitingBar';

function RoomLobbyPage() {
  const { roomCode } = useParams();
  const currentUser = useSelector(selectCurrentUser);

  const [notice, setNotice] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const noticeTimerRef = useRef(null);

  // Temporary static room state (Host mode only) until backend room APIs are implemented.
  const room = useMemo(
    () => buildTemporaryLobbyRoom({ roomCode, currentUser }),
    [roomCode, currentUser]
  );

  const role = resolveLobbyRole({
    room,
    currentUserId: currentUser?.id,
    staticRoleOverride: IS_TEMPORARY_STATIC_DATA ? STATIC_PREVIEW_ROLE : undefined,
  });

  const isHost = role === ROOM_ROLES.HOST;
  const apiUnavailable = IS_TEMPORARY_STATIC_DATA;
  const readiness = useMemo(() => getReadinessStats(room.participants), [room.participants]);

  const currentParticipant = useMemo(() => {
    const targetUserId = currentUser?.id || room.hostUserId;
    return room.participants.find((p) => p.userId === targetUserId) || null;
  }, [currentUser?.id, room.hostUserId, room.participants]);

  // Future backend hook: participants awaiting host approval must not see franchise setup.
  const isPendingAdmission = !isHost && !currentParticipant;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Auction Arena XI — ${room.roomName} Lobby`;
    return () => {
      document.title = previousTitle;
    };
  }, [room.roomName]);

  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!removeTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setRemoveTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [removeTarget]);

  const showNotice = (message) => {
    setNotice(message);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 4000);
  };

  const notifyApiUnavailable = (actionLabel) => {
    showNotice(
      `${actionLabel} is unavailable until the rooms backend API is connected. No changes were saved.`
    );
  };

  if (isPendingAdmission) {
    return (
      <LobbyStatusState
        icon="hourglass_top"
        badge="PENDING APPROVAL"
        title="Waiting for Host Approval"
        message="You can set up your franchise and select an available team colour once the host approves your join request."
      />
    );
  }

  const backdropSrc = isHost ? '/images/room_lobby_warroom.jpg' : '/images/room_lobby_tunnel.jpg';
  const scrimClass = isHost ? 'warroom-hero-scrim' : 'tunnel-hero-scrim';

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1120] text-[#F8FAFC] overflow-x-clip">
      <LobbyHeader
        room={room}
        role={role}
        readiness={readiness}
        isTemporaryData={IS_TEMPORARY_STATIC_DATA}
        apiUnavailable={apiUnavailable}
        onLeaveOrClose={() => notifyApiUnavailable(isHost ? 'Closing the room' : 'Leaving the room')}
      />

      <main className="flex-1">
        {/* Hero Command Strip */}
        <section className="relative overflow-hidden border-b border-slate-400/15">
          <div className="absolute inset-0 z-0 pointer-events-none">
            <img
              src={backdropSrc}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-center opacity-55"
            />
            <div className={`${scrimClass} absolute inset-0`} />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {isHost ? (
                <>
                  <div className="lg:col-span-7">
                    <LobbyInviteCard
                      roomCode={room.roomCode}
                      inviteLink={room.inviteLink}
                      hostUsername={room.hostUsername}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <HostLaunchBar
                      readiness={readiness}
                      apiUnavailable={apiUnavailable}
                      onStartAuction={() => notifyApiUnavailable('Starting the auction')}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="lg:col-span-7">
                    <ParticipantWaitingBar readiness={readiness} />
                  </div>
                  <div className="lg:col-span-5">
                    <LobbyInviteCard
                      roomCode={room.roomCode}
                      inviteLink={room.inviteLink}
                      hostUsername={room.hostUsername}
                      compact
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Main Workspace Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className={isHost ? 'lg:col-span-8' : 'lg:col-span-7'}>
              <LobbyRosterGrid
                participants={room.participants}
                maxParticipants={room.maxParticipants}
                currentUserId={currentParticipant?.userId}
                isHost={isHost}
                onRequestRemove={isHost ? (participant) => setRemoveTarget(participant) : undefined}
              />
            </div>

            <div className={isHost ? 'lg:col-span-4' : 'lg:col-span-5'}>
              {isHost ? (
                <HostJoinRequestsPanel
                  requests={room.pendingJoinRequests}
                  apiUnavailable={apiUnavailable}
                  onAccept={(req) => notifyApiUnavailable(`Accepting @${req.username}`)}
                  onReject={(req) => notifyApiUnavailable(`Rejecting @${req.username}`)}
                />
              ) : (
                <ParticipantFranchiseSetup
                  participant={currentParticipant}
                  participants={room.participants}
                  apiUnavailable={apiUnavailable}
                />
              )}
            </div>
          </div>

          <LobbyRulesStrip />
        </section>
      </main>

      {/* Clean Compact Footer */}
      <footer className="border-t border-slate-400/15 bg-[#080D1A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-7 h-7 rounded-md object-contain bg-[#121B2E] border border-slate-400/20 p-0.5"
            />
            <span className="font-headline text-[15px] text-[#F8FAFC] tracking-wide">
              AUCTION ARENA XI
            </span>
          </div>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link
              to="/privacy-policy"
              className="text-[13px] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms-and-conditions"
              className="text-[13px] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              Terms and Conditions
            </Link>
          </nav>

          <p className="text-[12px] text-[#64748B]">
            Not affiliated with BCCI, ICC, or IPL • © 2026 Auction Arena XI
          </p>
        </div>
      </footer>

      {/* Host-only Remove Confirmation Modal */}
      {isHost && removeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-participant-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setRemoveTarget(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div className="broadcast-card w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-400/15 flex items-center justify-between bg-[#0E1628]">
              <h2 id="remove-participant-title" className="font-headline text-[19px] text-[#F8FAFC]">
                Remove Participant?
              </h2>
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                aria-label="Close confirmation dialog"
                className="w-8 h-8 rounded-lg bg-slate-800/80 border border-slate-600/50 text-[#94A3B8] hover:text-[#F8FAFC] inline-flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-[14px] text-[#CBD5E1] leading-relaxed">
                Remove <strong className="text-[#F8FAFC]">{removeTarget.fullName}</strong>{' '}
                (<span className="text-[#7DD3FC]">@{removeTarget.username}</span>) from{' '}
                <strong className="text-[#F8FAFC]">{room.roomName}</strong>? They will need host approval to request entry again.
              </p>

              {apiUnavailable && (
                <p className="text-[12px] text-[#94A3B8] rounded-lg bg-[#0E1628] border border-slate-600/40 px-3 py-2">
                  Removing participants requires the rooms backend API (not connected yet).
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRemoveTarget(null)}
                  className="px-4 py-2 rounded-lg bg-[#1E293B] border border-slate-600/60 text-[#F8FAFC] text-[13px] font-medium hover:border-slate-500 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = removeTarget;
                    setRemoveTarget(null);
                    notifyApiUnavailable(`Removing @${target.username}`);
                  }}
                  aria-disabled={apiUnavailable}
                  className="px-4 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-white text-[13px] font-semibold transition-colors"
                >
                  Confirm Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calm Neutral Feedback Toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl bg-[#162136] border border-[#38BDF8]/40 px-4 py-3 shadow-2xl flex items-start gap-2.5"
        >
          <span className="material-symbols-outlined text-[18px] text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true">
            info
          </span>
          <p className="text-[13px] text-[#E2E8F0] flex-1 leading-snug">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="text-[#94A3B8] hover:text-[#F8FAFC] shrink-0"
          >
            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">close</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default RoomLobbyPage;
