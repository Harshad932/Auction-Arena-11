import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { useLogoutUserMutation } from '../features/auth/authApi';
import { clearCredentials, selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import { useChangePasswordMutation, useGetMyProfileQuery } from '../features/users/usersApi';
import {
  useAcceptJoinRequestMutation,
  useCancelJoinRequestMutation,
  useCreateJoinRequestMutation,
  useCreateRoomMutation,
  useGetCurrentRoomQuery,
  useGetMyPendingJoinRequestQuery,
  useRejectJoinRequestMutation,
} from '../features/rooms/roomsApi';
import {
  useGetMyNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../features/notifications/notificationsApi';
import CreateRoomModal from '../features/dashboard/CreateRoomModal';
import ChangePasswordModal from '../features/dashboard/ChangePasswordModal';
import { connectSocketWithToken, disconnectSocket } from '../services/socket/socketClient';
import { baseApi } from '../services/api/baseApi';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

function getInitials(fullName, username) {
  const source = (fullName || '').trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (username || '').trim().slice(0, 2).toUpperCase() || '--';
}

function formatMemberSince(dateValue) {
  if (!dateValue) return '—';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatRelativeTime(dateValue) {
  if (!dateValue) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function getGreetingName(fullName, username) {
  const source = (fullName || username || '').trim();
  if (!source) return '';
  return source.split(/\s+/)[0].toUpperCase();
}

function formatRoomRoute(room) {
  if (!room) return { path: '/dashboard', label: 'Return to Room' };
  if (room.status === 'EVALUATING') {
    return { path: `/rooms/${room.roomCode}/evaluating`, label: 'Return to AI Evaluation' };
  }
  if (room.status === 'COMPLETED') {
    return { path: `/rooms/${room.roomCode}/playing-xi`, label: 'Return to Playing XI' };
  }
  if (room.status === 'LIVE' || room.status === 'PAUSED') {
    return { path: `/rooms/${room.roomCode}/auction`, label: 'Resume Auction' };
  }
  if (room.role === 'HOST') {
    return { path: `/rooms/${room.roomCode}`, label: 'Return to Host Lobby' };
  }
  return { path: `/rooms/${room.roomCode}/participant`, label: 'Return to Lobby' };
}

function getStatusBadge(status) {
  switch (status) {
    case 'LIVE':
      return { label: 'LIVE BIDDING', cls: 'bg-success/15 border-success/40 text-success', dot: true };
    case 'PAUSED':
      return { label: 'PAUSED', cls: 'bg-secondary/15 border-secondary/40 text-secondary', dot: false };
    case 'COMPLETED':
      return { label: 'PLAYING XI', cls: 'bg-primary-container/15 border-primary/40 text-primary', dot: false };
    case 'EVALUATING':
      return { label: 'AI EVALUATING', cls: 'bg-secondary/15 border-secondary/40 text-secondary', dot: false };
    case 'READY':
      return { label: 'READY', cls: 'bg-success/15 border-success/40 text-success', dot: true };
    default:
      return { label: 'WAITING IN LOBBY', cls: 'bg-primary-container/15 border-primary/40 text-primary', dot: false };
  }
}

function formatCrores(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num)) return '—';
  return `₹${(num / 10_000_000).toFixed(2)} Cr`;
}

function getNotificationIcon(type) {
  switch (type) {
    case 'JOIN_REQUEST':
      return { icon: 'person_add', cls: 'bg-secondary/15 border-secondary/40 text-secondary' };
    case 'JOIN_ACCEPTED':
      return { icon: 'check_circle', cls: 'bg-success/15 border-success/40 text-success' };
    case 'JOIN_REJECTED':
    case 'PARTICIPANT_REMOVED':
      return { icon: 'person_remove', cls: 'bg-error-container/60 border-error/40 text-error' };
    case 'OUTBID':
      return { icon: 'trending_up', cls: 'bg-error-container/60 border-error/40 text-error' };
    case 'AUCTION_STARTED':
      return { icon: 'gavel', cls: 'bg-success/15 border-success/40 text-success' };
    case 'HOST_TRANSFERRED':
      return { icon: 'workspace_premium', cls: 'bg-secondary/15 border-secondary/40 text-secondary' };
    default:
      return { icon: 'notifications', cls: 'bg-primary-container/15 border-primary/40 text-primary' };
  }
}

function DashboardPage() {
  const rootRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const copyTimerRef = useRef(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const accessToken = useSelector(selectAccessToken);

  const [logoutUser] = useLogoutUserMutation();
  const [changePassword] = useChangePasswordMutation();
  const [createRoom] = useCreateRoomMutation();
  const [createJoinRequest] = useCreateJoinRequestMutation();
  const [cancelJoinRequest, { isLoading: isCancellingRequest }] = useCancelJoinRequestMutation();
  const [acceptJoinRequest] = useAcceptJoinRequestMutation();
  const [rejectJoinRequest] = useRejectJoinRequestMutation();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAllRead }] = useMarkAllNotificationsReadMutation();

  const { data: profileResponse } = useGetMyProfileQuery();
  const profile = profileResponse?.data?.user || currentUser;

  const { data: currentRoomResponse, refetch: refetchCurrentRoom } = useGetCurrentRoomQuery(
    undefined,
    { pollingInterval: 5000 }
  );
  const activeRoom = currentRoomResponse?.data?.room || null;

  const { data: pendingReqResponse, refetch: refetchPendingRequest } = useGetMyPendingJoinRequestQuery(
    undefined,
    { pollingInterval: 4000 }
  );
  const pendingJoinRequest = pendingReqResponse?.data?.request || null;

  const { data: notifResponse, refetch: refetchNotifications } = useGetMyNotificationsQuery(
    undefined,
    { pollingInterval: 10000 }
  );
  const notifications = notifResponse?.data?.notifications || [];
  const unreadCount = notifResponse?.data?.unreadCount || 0;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [changePwModalOpen, setChangePwModalOpen] = useState(false);

  const [inviteCode, setInviteCode] = useState('');
  const [joinFeedback, setJoinFeedback] = useState({ message: '', tone: 'secondary' });
  const [isSendingJoin, setIsSendingJoin] = useState(false);
  const [rejectedNotice, setRejectedNotice] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [busyNotifId, setBusyNotifId] = useState(null);
  const [notifError, setNotifError] = useState('');
  const [liveClockSec, setLiveClockSec] = useState(null);

  useHomepageMotion(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Dashboard';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => () => window.clearTimeout(copyTimerRef.current), []);

  // Countdown for live lot snapshot inside #active-room
  useEffect(() => {
    const snap = activeRoom?.liveSnapshot;
    if (!snap || snap.isPaused || snap.phase !== 'BIDDING' || !snap.phaseEndsAt) {
      setLiveClockSec(null);
      return undefined;
    }
    const tick = () => {
      setLiveClockSec(Math.max(0, Math.ceil((snap.phaseEndsAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [activeRoom?.liveSnapshot]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Real-time Socket.IO events for join requests, rooms, and notifications
  useEffect(() => {
    if (!accessToken) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const handleRequestAccepted = (payload) => {
      refetchNotifications();
      refetchCurrentRoom();
      if (payload?.roomCode) {
        navigate(`/rooms/${payload.roomCode}/participant`, { replace: true });
      }
    };

    const handleRequestRejected = (payload) => {
      const msg = payload?.roomCode
        ? `Your join request for #${payload.roomCode} was declined by the host.`
        : 'Your join request was declined by the host.';
      setRejectedNotice(msg);
      refetchPendingRequest();
      refetchNotifications();
    };

    const handleNotificationNew = () => {
      refetchNotifications();
      refetchCurrentRoom();
    };

    sock.on('room:requestAccepted', handleRequestAccepted);
    sock.on('room:requestRejected', handleRequestRejected);
    sock.on('notification:new', handleNotificationNew);

    return () => {
      sock.off('room:requestAccepted', handleRequestAccepted);
      sock.off('room:requestRejected', handleRequestRejected);
      sock.off('notification:new', handleNotificationNew);
    };
  }, [accessToken, navigate, refetchCurrentRoom, refetchNotifications, refetchPendingRequest]);

  const fullName = (profile?.fullName || '').trim();
  const username = (profile?.username || '').trim();
  const displayName = fullName || username || 'Player';
  const initials = getInitials(fullName, username);
  const handle = username ? `@${username}` : '—';
  const email = profile?.email || '—';
  const memberSince = formatMemberSince(profile?.createdAt);
  const greetingName = getGreetingName(fullName, username);

  const hasActiveRoom = Boolean(activeRoom);
  const roomNav = formatRoomRoute(activeRoom);
  const statusBadge = activeRoom ? getStatusBadge(activeRoom.status) : null;
  const liveSnapshot = activeRoom?.liveSnapshot || null;

  const myParticipant = useMemo(() => {
    if (!activeRoom || !profile?.id) return null;
    return activeRoom.participants?.find((p) => p.userId === profile.id) || null;
  }, [activeRoom, profile?.id]);

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // Clear local session even when the server is unreachable.
    } finally {
      disconnectSocket();
      dispatch(clearCredentials());
      dispatch(baseApi.util.invalidateTags(['Room', 'User', 'Notification']));
      navigate('/login', { replace: true });
    }
  };

  const handleCreateRoom = async (payload) => {
    const response = await createRoom(payload).unwrap();
    const createdRoom = response?.data?.room;
    if (!createdRoom?.roomCode) {
      throw { data: { message: 'Room was created, but no room code was returned.' } };
    }
    setCreateModalOpen(false);
    navigate(`/rooms/${createdRoom.roomCode}`);
  };

  const handleChangePassword = async (payload) => changePassword(payload).unwrap();

  const handleJoinSubmit = async (event) => {
    event.preventDefault();
    if (hasActiveRoom || isSendingJoin) return;

    const cleanCode = inviteCode.trim();
    if (!cleanCode) {
      setJoinFeedback({ message: 'Enter a room code first (e.g. AX-718).', tone: 'error' });
      return;
    }

    setIsSendingJoin(true);
    setRejectedNotice('');
    setJoinFeedback({ message: '', tone: 'secondary' });
    try {
      const res = await createJoinRequest({ roomCode: cleanCode }).unwrap();
      const reqData = res?.data?.request;
      setJoinFeedback({
        message: reqData?.roomCode
          ? `Join request sent for #${reqData.roomCode} (${reqData.roomName}) — waiting for host approval.`
          : 'Join request sent — waiting for host approval.',
        tone: 'secondary',
      });
      setInviteCode('');
      refetchPendingRequest();
    } catch (err) {
      setJoinFeedback({
        message:
          err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to send join request right now.',
        tone: 'error',
      });
    } finally {
      setIsSendingJoin(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!pendingJoinRequest || isCancellingRequest) return;
    try {
      await cancelJoinRequest(pendingJoinRequest.id).unwrap();
      setJoinFeedback({ message: '', tone: 'secondary' });
      setRejectedNotice('');
      refetchPendingRequest();
      refetchNotifications();
    } catch (err) {
      setJoinFeedback({
        message: err?.data?.message || 'Unable to cancel join request.',
        tone: 'error',
      });
      refetchPendingRequest();
    }
  };

  const handleCopyInviteCode = async () => {
    if (!activeRoom?.roomCode) return;
    const formatted = `#${activeRoom.roomCode}`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(formatted);
      setCopyStatus(`Copied ${formatted}!`);
    } catch {
      setCopyStatus(`Copy failed — ${formatted}`);
    }
    window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyStatus(''), 2200);
  };

  const handleNotifJoinAction = async (notif, action) => {
    const requestId = notif.actionMeta?.requestId;
    if (!notif.roomCode || !requestId || busyNotifId) return;
    setBusyNotifId(notif.id);
    setNotifError('');
    try {
      if (action === 'accept') {
        await acceptJoinRequest({ roomIdentifier: notif.roomCode, requestId }).unwrap();
      } else {
        await rejectJoinRequest({ roomIdentifier: notif.roomCode, requestId }).unwrap();
      }
      refetchNotifications();
      refetchCurrentRoom();
    } catch (err) {
      setNotifError(err?.data?.message || 'Could not process this join request.');
      refetchNotifications();
    } finally {
      setBusyNotifId(null);
    }
  };

  const handleMarkSingleRead = async (notif) => {
    if (notif.isRead) return;
    try {
      await markRead(notif.id).unwrap();
    } catch {
      // Non-fatal
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAllRead) return;
    try {
      await markAllRead().unwrap();
    } catch {
      // Non-fatal
    }
  };

  const firstPendingReq =
    activeRoom?.role === 'HOST' && activeRoom.pendingJoinRequests?.length > 0
      ? activeRoom.pendingJoinRequests[0]
      : null;

  const feedbackToneClass =
    joinFeedback.tone === 'error'
      ? 'text-error'
      : joinFeedback.tone === 'success'
        ? 'text-success'
        : 'text-secondary';

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col overflow-x-clip">
      {/* 1. Authenticated Top Navbar */}
      <header className="sticky top-0 z-50 bg-surface-container-lowest/85 backdrop-blur-md border-b border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-2.5 flex items-center justify-between gap-gutter-md">
          <a href="#lobby-hero" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI Logo"
              className="w-10 h-10 rounded-DEFAULT object-contain bg-surface-container-low border border-secondary/30 p-0.5 transition-transform duration-state-change group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-on-surface tracking-tight leading-none">
                AUCTION ARENA XI
              </span>
              <span className="font-mono text-label-sm text-secondary uppercase tracking-widest mt-0.5">
                OWNER LOBBY
              </span>
            </div>
          </a>

          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-gutter-xl">
            <a
              href="#lobby-hero"
              aria-current="page"
              className="nav-link-underline nav-active font-body text-label-lg text-primary transition-colors duration-state-change"
            >
              Lobby
            </a>
            <a
              href="#active-room"
              className="nav-link-underline inline-flex items-center gap-2 font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
            >
              <span
                className={`w-2 h-2 rounded-full ${hasActiveRoom ? 'bg-success' : 'bg-outline'}`}
                aria-hidden="true"
              />
              <span>Active Room</span>
            </a>
          </nav>

          <div className="flex items-center gap-gutter-sm shrink-0 relative">
            {/* Live Database-Backed Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                id="notifications-btn"
                type="button"
                aria-label="Open notifications"
                aria-expanded={notificationsOpen}
                aria-haspopup="true"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotificationsOpen((prev) => !prev);
                }}
                className="relative inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline-variant/80 text-on-surface hover:text-primary hover:border-primary/60 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  notifications
                </span>
                {unreadCount > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-primary-container text-on-primary-container font-mono text-mono-sm leading-none inline-flex items-center justify-center tabular-nums border border-surface-container-lowest">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {notificationsOpen ? (
                <div
                  role="region"
                  aria-label="Notifications"
                  className="absolute right-0 mt-3 w-96 max-w-[92vw] rounded-lg bg-surface-container-low/95 backdrop-blur-md border border-outline-variant/70 shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-gutter-md py-3 border-b border-outline-variant/50 flex items-center justify-between gap-2 bg-surface-container/60">
                    <div className="flex items-center gap-2">
                      <span className="font-headline text-title-md text-on-surface uppercase tracking-wide">
                        Notifications
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-container/20 text-primary font-mono text-mono-sm tabular-nums">
                        {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                      </span>
                    </div>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        disabled={isMarkingAllRead}
                        onClick={handleMarkAllRead}
                        className="font-body text-label-md text-primary hover:underline transition-colors disabled:opacity-60"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>

                  {notifError ? (
                    <div className="px-gutter-md py-2 bg-error-container/30 border-b border-error/40 text-error font-body text-label-sm">
                      {notifError}
                    </div>
                  ) : null}

                  <div className="divide-y divide-outline-variant/40 max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-gutter-md text-center font-body text-body-md text-on-surface-variant">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((item) => {
                        const iconMeta = getNotificationIcon(item.type);
                        const resolved = item.actionMeta?.resolved;
                        const canActOnJoin =
                          item.type === 'JOIN_REQUEST' &&
                          item.actionMeta?.requestId &&
                          !resolved &&
                          activeRoom?.role === 'HOST' &&
                          activeRoom?.roomCode === item.roomCode;
                        const isBusy = busyNotifId === item.id;

                        return (
                          <div
                            key={item.id}
                            onClick={() => handleMarkSingleRead(item)}
                            className={`p-gutter-md hover:bg-surface-container/50 transition-colors cursor-pointer ${
                              !item.isRead ? 'bg-secondary/5' : ''
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={`w-8 h-8 rounded-DEFAULT border inline-flex items-center justify-center shrink-0 mt-0.5 ${iconMeta.cls}`}
                              >
                                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                  {iconMeta.icon}
                                </span>
                              </span>
                              <div className="flex-1 min-w-0">
                                <p className="font-body text-body-md text-on-surface text-pretty">
                                  {item.title}
                                </p>
                                <p className="font-body text-label-sm text-on-surface-variant mt-0.5">
                                  {`${formatRelativeTime(item.createdAt)}${item.message ? ` · ${item.message}` : ''}`}
                                </p>

                                {resolved ? (
                                  <p
                                    className={`mt-2 font-body text-label-md ${
                                      resolved === 'ACCEPTED'
                                        ? 'text-success'
                                        : resolved === 'REJECTED'
                                          ? 'text-error'
                                          : 'text-outline'
                                    }`}
                                  >
                                    {resolved === 'ACCEPTED'
                                      ? `Accepted into #${item.roomCode}`
                                      : resolved === 'REJECTED'
                                        ? 'Request declined'
                                        : 'Request cancelled'}
                                  </p>
                                ) : canActOnJoin ? (
                                  <div className="mt-2.5 flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleNotifJoinAction(item, 'accept');
                                      }}
                                      className="px-3 py-1 rounded-DEFAULT bg-success text-on-success font-body text-label-md hover:brightness-110 disabled:opacity-60"
                                    >
                                      Accept
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleNotifJoinAction(item, 'reject');
                                      }}
                                      className="px-3 py-1 rounded-DEFAULT bg-error-container/70 border border-error/45 text-on-error-container font-body text-label-md hover:bg-error-container disabled:opacity-60"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                onClick={() => {
                  setNotificationsOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-DEFAULT bg-surface-container-high border border-outline-variant/80 hover:border-primary/60 transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="w-7 h-7 rounded-sm bg-primary-container text-on-primary-container font-headline text-label-lg inline-flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden sm:inline font-body text-label-lg text-on-surface">
                  {displayName}
                </span>
                <span className="material-symbols-outlined text-on-surface-variant text-title-md" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {profileMenuOpen ? (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 mt-3 w-80 rounded-lg bg-surface-container-low/95 backdrop-blur-md border border-outline-variant/70 shadow-2xl overflow-hidden z-50"
                >
                  <div className="p-gutter-md bg-surface-container/70 border-b border-outline-variant/50">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-DEFAULT bg-primary-container text-on-primary-container font-headline text-title-lg inline-flex items-center justify-center shrink-0">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <p className="font-body text-title-md text-on-surface truncate">
                          {displayName}
                        </p>
                        <p className="inline-flex items-center gap-1 font-mono text-mono-sm text-primary">
                          <span>{handle}</span>
                          <span className="material-symbols-outlined text-label-md text-outline" aria-hidden="true">
                            lock
                          </span>
                        </p>
                      </div>
                    </div>

                    <dl className="mt-4 pt-3 border-t border-outline-variant/40 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-body text-label-sm text-outline">Email</dt>
                        <dd className="font-body text-label-md text-on-surface truncate">{email}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-body text-label-sm text-outline">Member Since</dt>
                        <dd className="font-mono text-mono-sm text-on-surface-variant">
                          {memberSince}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="p-2 flex flex-col gap-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setChangePwModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-DEFAULT text-left font-body text-label-lg text-on-surface hover:bg-surface-container-high hover:text-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                        key
                      </span>
                      <span>Change Password</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-DEFAULT text-left font-body text-label-lg text-error hover:bg-error-container/40 transition-colors"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        logout
                      </span>
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <div className="md:hidden bg-surface-container-low border-t border-outline-variant/40 px-gutter-md py-gutter-md">
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-gutter-sm">
              <a
                href="#lobby-hero"
                aria-current="page"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 font-body text-label-lg text-primary"
              >
                Lobby
              </a>
              <a
                href="#active-room"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 inline-flex items-center gap-2 font-body text-label-lg text-on-surface-variant hover:text-primary"
              >
                <span
                  className={`w-2 h-2 rounded-full ${hasActiveRoom ? 'bg-success' : 'bg-outline'}`}
                  aria-hidden="true"
                />
                <span>Active Room</span>
              </a>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        {/* SECTION A: Stadium Hero Stage */}
        <section
          id="lobby-hero"
          className="relative min-h-[calc(100vh-4rem)] grid place-items-center overflow-hidden border-b border-outline-variant/40"
        >
          <div className="absolute inset-0 z-0 pointer-events-none">
            <img
              src="/images/hero_stadium_night.jpg"
              alt="Floodlit cricket stadium at night"
              className="w-full h-full object-cover object-center animate-floodlight"
            />
            <div className="lobby-hero-scrim absolute inset-0" />
          </div>

          <div className="relative z-10 w-full max-w-7xl mx-auto px-gutter-md md:px-page-margin pt-6 pb-8 lg:pt-8 lg:pb-10">
            <div className="max-w-3xl mb-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/80 border border-primary/40 mb-3 backdrop-blur-sm">
                <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">
                  PRIVATE CRICKET AUCTION LOBBY
                </span>
              </div>
              <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface uppercase tracking-tight text-balance">
                {greetingName ? `READY TO OWN THE NIGHT, ${greetingName}?` : 'READY TO OWN THE NIGHT?'}
              </h1>
              <p className="mt-3 font-body text-body-lg text-on-surface max-w-2xl text-pretty">
                Launch a private arena with friends or jump straight into a live bidding table.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
              {/* Create Auction Room Card */}
              <div className="card-3d rounded-lg bg-surface-container-low/90 backdrop-blur-sm border border-outline-variant/60 p-gutter-lg flex flex-col h-full">
                <div className="flex items-start justify-between gap-gutter-md mb-3">
                  <div>
                    <span className="font-mono text-mono-sm text-primary uppercase tracking-widest">
                      HOST AN ARENA
                    </span>
                    <h2 className="mt-1.5 font-headline text-headline-md text-on-surface">
                      Create Auction Room
                    </h2>
                  </div>
                  <div className="w-12 h-12 rounded-md bg-primary-container/15 border border-primary/45 text-primary inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      gavel
                    </span>
                  </div>
                </div>

                <p className="font-body text-body-md text-on-surface-variant text-pretty mb-4">
                  Start a private room for 2–10 friends, approve join requests, and run the live auction clock.
                </p>

                <div className="flex flex-wrap items-center gap-3 py-2 px-4 rounded-DEFAULT bg-surface-container-lowest/70 border border-outline-variant/40 mb-5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-on-surface">
                    <span className="material-symbols-outlined text-label-lg text-primary" aria-hidden="true">
                      lock
                    </span>
                    <span>Private Code</span>
                  </span>
                  <span className="text-outline-variant" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-on-surface tabular-nums">
                    <span className="material-symbols-outlined text-label-lg text-secondary" aria-hidden="true">
                      account_balance_wallet
                    </span>
                    <span>₹120 Cr Purse</span>
                  </span>
                  <span className="text-outline-variant" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm text-on-surface">
                    <span className="material-symbols-outlined text-label-lg text-primary" aria-hidden="true">
                      verified_user
                    </span>
                    <span>Full Host Control</span>
                  </span>
                </div>

                <div className="mt-auto space-y-2">
                  {hasActiveRoom ? (
                    <p className="font-body text-label-sm text-primary text-center">
                      Already in #{activeRoom.roomCode} ({activeRoom.roomName}).{' '}
                      <Link to={roomNav.path} className="underline font-semibold hover:text-on-surface">
                        {roomNav.label}
                      </Link>
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={hasActiveRoom}
                    aria-disabled={hasActiveRoom}
                    title={
                      hasActiveRoom
                        ? `Already in #${activeRoom.roomCode}. Close or leave it first.`
                        : undefined
                    }
                    onClick={() => {
                      if (!hasActiveRoom) setCreateModalOpen(true);
                    }}
                    className="btn-gaming btn-gaming-primary magnetic-btn w-full py-3 px-gutter-lg rounded-DEFAULT text-on-primary-container font-body text-label-lg inline-flex items-center justify-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-title-lg btn-icon-anim relative z-10" aria-hidden="true">
                      add_circle
                    </span>
                    <span className="relative z-10">Create Room</span>
                  </button>
                </div>
              </div>

              {/* Join Auction Room Card */}
              <div className="card-3d card-3d-gold rounded-lg bg-surface-container-low/90 backdrop-blur-sm border border-outline-variant/60 p-gutter-lg flex flex-col h-full">
                <div className="flex items-start justify-between gap-gutter-md mb-3">
                  <div>
                    <span className="font-mono text-mono-sm text-secondary uppercase tracking-widest">
                      JOIN WITH CODE
                    </span>
                    <h2 className="mt-1.5 font-headline text-headline-md text-on-surface">
                      Join Auction Room
                    </h2>
                  </div>
                  <div className="w-12 h-12 rounded-md bg-secondary/15 border border-secondary/45 text-secondary inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      confirmation_number
                    </span>
                  </div>
                </div>

                <p className="font-body text-body-md text-on-surface-variant text-pretty mb-4">
                  Enter a room code to request a seat from the host.
                </p>

                <form onSubmit={handleJoinSubmit} className="mt-auto flex flex-col gap-gutter-md">
                  <div>
                    <label htmlFor="invite-code-input" className="sr-only">
                      Enter invite code
                    </label>
                    <input
                      id="invite-code-input"
                      type="text"
                      autoComplete="off"
                      disabled={hasActiveRoom}
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter invite code (e.g. #AX-512)"
                      className="arena-input arena-input-gold w-full px-4 py-3 rounded-DEFAULT border font-mono text-mono-md disabled:opacity-50"
                    />

                    {!hasActiveRoom && pendingJoinRequest && !rejectedNotice ? (
                      <p className="mt-2 font-body text-label-md text-secondary">
                        Request pending for #{pendingJoinRequest.roomCode} ({pendingJoinRequest.roomName}) — waiting for host approval.{' '}
                        <button
                          type="button"
                          disabled={isCancellingRequest}
                          onClick={handleCancelRequest}
                          className="underline font-semibold text-error hover:text-on-surface disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </p>
                    ) : !hasActiveRoom && rejectedNotice ? (
                      <p className="mt-2 font-body text-label-md text-error">{rejectedNotice}</p>
                    ) : joinFeedback.message ? (
                      <p className={`mt-2 font-body text-label-md ${feedbackToneClass}`}>
                        {joinFeedback.message}
                      </p>
                    ) : null}
                  </div>

                  {hasActiveRoom ? (
                    <p className="font-body text-label-sm text-secondary text-center">
                      Already in #{activeRoom.roomCode} ({activeRoom.roomName}).{' '}
                      <Link to={roomNav.path} className="underline font-semibold hover:text-on-surface">
                        {roomNav.label}
                      </Link>
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={hasActiveRoom || isSendingJoin}
                    aria-disabled={hasActiveRoom}
                    title={
                      hasActiveRoom
                        ? `Already in #${activeRoom.roomCode}. Close or leave it first.`
                        : undefined
                    }
                    className="btn-gaming btn-gaming-gold magnetic-btn w-full py-3 px-gutter-lg rounded-DEFAULT text-on-secondary font-body text-label-lg inline-flex items-center justify-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-title-lg btn-icon-anim relative z-10" aria-hidden="true">
                      login
                    </span>
                    <span className="relative z-10">
                      {isSendingJoin ? 'Sending Request...' : 'Request to Join'}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B: 100% Real "Your Current Room" Spotlight */}
        <section id="active-room" className="arena-section-glow py-8 md:py-10 border-b border-outline-variant/40">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-4">
              <div className="flex items-center gap-3">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${hasActiveRoom ? 'bg-success' : 'bg-outline'}`}
                  aria-hidden="true"
                />
                <h2 className="font-headline text-headline-md text-on-surface uppercase tracking-wide">
                  YOUR CURRENT ROOM
                </h2>
              </div>
            </div>

            {activeRoom ? (
              <div className="space-y-3">
                <div className="card-steady-spotlight rounded-lg bg-surface-container-low border border-outline-variant/60 p-gutter-md">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-center">
                    {/* Live Lot Snapshot when LIVE/PAUSED */}
                    {liveSnapshot ? (
                      <div className="lg:col-span-3 flex items-center gap-4">
                        <div className="relative w-24 h-28 rounded-DEFAULT overflow-hidden border border-primary/50 bg-surface-container-lowest shrink-0">
                          {liveSnapshot.photographKey ? (
                            <img
                              src={`/${liveSnapshot.photographKey}`}
                              alt={liveSnapshot.playerName}
                              className="w-full h-full object-contain object-bottom"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-primary font-headline text-headline-md">
                              {liveSnapshot.playerName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="absolute inset-x-0 bottom-0 bg-surface-container-lowest/90 px-2 py-1 border-t border-primary/40 flex items-center justify-center gap-1">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                liveSnapshot.isPaused ? 'bg-secondary' : 'bg-success'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-label-sm text-primary uppercase">
                              {liveSnapshot.isPaused ? 'PAUSED' : 'LIVE LOT'}
                            </span>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <p className="font-mono text-label-sm text-outline uppercase">
                            {`Lot #${liveSnapshot.lotNumber}`}
                          </p>
                          <p className="font-headline text-title-lg text-on-surface truncate">
                            {liveSnapshot.playerName}
                          </p>
                          <p className="mt-1 font-mono text-mono-md text-secondary tabular-nums">
                            {`₹${Number(liveSnapshot.currentBidCrores).toFixed(2)} Cr`}
                          </p>
                          {liveClockSec !== null ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-mono-sm text-error tabular-nums">
                              <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                                timer
                              </span>
                              <span>{`${String(liveClockSec).padStart(2, '0')}s LEFT`}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    <div
                      className={`${
                        liveSnapshot
                          ? 'lg:col-span-6 lg:border-x lg:border-outline-variant/40 lg:px-gutter-lg'
                          : 'lg:col-span-9'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 mb-2.5">
                        <span className="px-2.5 py-0.5 rounded-sm bg-surface-container-highest border border-outline-variant text-on-surface font-mono text-mono-sm tabular-nums">
                          #{activeRoom.roomCode}
                        </span>
                        {statusBadge ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm border font-mono text-mono-sm ${statusBadge.cls}`}
                          >
                            {statusBadge.dot ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                            ) : null}
                            <span>{statusBadge.label}</span>
                          </span>
                        ) : null}
                        <span className="px-2.5 py-0.5 rounded-sm bg-secondary/15 border border-secondary/40 text-secondary font-mono text-mono-sm">
                          {activeRoom.role}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-sm bg-primary-container/15 border border-primary/40 text-primary font-mono text-mono-sm tabular-nums">
                          {`${activeRoom.participants?.length || 0} / ${activeRoom.maxParticipants || 10} Owners`}
                        </span>
                      </div>

                      <h3 className="font-headline text-headline-md text-on-surface">
                        {activeRoom.roomName}
                      </h3>

                      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-outline-variant/40">
                        <div>
                          <p className="font-body text-label-sm text-outline">Franchise</p>
                          <p className="font-mono text-mono-sm text-on-surface mt-0.5 truncate">
                            {myParticipant?.franchise
                              ? `${myParticipant.franchise.abbreviation} · ${myParticipant.franchise.teamName}`
                              : 'Not set yet'}
                          </p>
                        </div>
                        <div>
                          <p className="font-body text-label-sm text-outline">Purse Left</p>
                          <p className="font-mono text-mono-sm text-secondary tabular-nums mt-0.5">
                            {myParticipant?.franchise
                              ? formatCrores(myParticipant.franchise.remainingPurse)
                              : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="font-body text-label-sm text-outline">Squad</p>
                          <p className="font-mono text-mono-sm text-on-surface tabular-nums mt-0.5">
                            {myParticipant?.franchise
                              ? `${myParticipant.franchise.squadCount} / 20`
                              : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="font-body text-label-sm text-outline">Overseas</p>
                          <p className="font-mono text-mono-sm text-primary tabular-nums mt-0.5">
                            {myParticipant?.franchise
                              ? `${myParticipant.franchise.overseasCount} / 8`
                              : '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-3 flex flex-col gap-3">
                      <button
                        id="resume-auction-btn"
                        type="button"
                        onClick={() => navigate(roomNav.path)}
                        className="btn-gaming btn-gaming-primary magnetic-btn w-full py-3.5 px-gutter-lg rounded-DEFAULT text-on-primary-container font-body text-label-lg inline-flex items-center justify-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">
                          play_arrow
                        </span>
                        <span className="relative z-10">{roomNav.label}</span>
                      </button>

                      <button
                        id="copy-invite-btn"
                        type="button"
                        onClick={handleCopyInviteCode}
                        className="btn-gaming btn-gaming-outline w-full py-3 px-gutter-lg rounded-DEFAULT text-on-surface font-body text-label-lg inline-flex items-center justify-center gap-gutter-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span className="material-symbols-outlined text-title-md relative z-10" aria-hidden="true">
                          content_copy
                        </span>
                        <span className="relative z-10">
                          {copyStatus || 'Copy Invite Code'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {firstPendingReq ? (
                  <div className="rounded-DEFAULT bg-secondary/10 border border-secondary/45 px-gutter-lg py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">
                        person_add
                      </span>
                      <p className="font-body text-body-md text-on-surface">
                        <strong className="font-semibold">
                          {activeRoom.pendingJoinRequests.length} pending join request
                          {activeRoom.pendingJoinRequests.length > 1 ? 's' : ''}
                        </strong>{' '}
                        {`— latest from @${firstPendingReq.username} for #${activeRoom.roomCode}.`}
                      </p>
                    </div>
                    <Link
                      to={`/rooms/${activeRoom.roomCode}`}
                      className="px-4 py-1.5 rounded-DEFAULT bg-secondary text-on-secondary font-body text-label-md hover:brightness-110 transition-all"
                    >
                      Review in Lobby
                    </Link>
                  </div>
                ) : null}
              </div>
            ) : pendingJoinRequest ? (
              <div className="rounded-lg bg-surface-container-low border border-secondary/45 p-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-md bg-secondary/15 border border-secondary/45 text-secondary inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      hourglass_top
                    </span>
                  </div>
                  <div>
                    <span className="px-2.5 py-0.5 rounded-sm bg-secondary/15 border border-secondary/40 text-secondary font-mono text-mono-sm">
                      PENDING APPROVAL
                    </span>
                    <h3 className="mt-1.5 font-headline text-title-lg text-on-surface">
                      Room #{pendingJoinRequest.roomCode} · {pendingJoinRequest.roomName}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant mt-0.5">
                      Waiting for host approval. Once accepted, create your franchise and claim any available team colour.
                    </p>
                  </div>
                </div>
                <button
                  id="cancel-request-btn"
                  type="button"
                  disabled={isCancellingRequest}
                  onClick={handleCancelRequest}
                  className="px-5 py-2.5 rounded-DEFAULT bg-error-container/70 border border-error/45 text-on-error-container font-body text-label-lg hover:bg-error-container transition-colors shrink-0 disabled:opacity-60"
                >
                  {isCancellingRequest ? 'Cancelling...' : 'Cancel Request'}
                </button>
              </div>
            ) : (
              <div className="rounded-lg bg-surface-container-low border border-outline-variant/60 p-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-md bg-surface-container-high border border-outline-variant text-primary inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      stadium
                    </span>
                  </div>
                  <div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      No Active Room Yet
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant mt-1 text-pretty">
                      Create a private arena above or enter a friend&apos;s invite code to kick off tonight&apos;s auction.
                    </p>
                  </div>
                </div>
                <a
                  href="#lobby-hero"
                  className="btn-gaming btn-gaming-outline px-5 py-2.5 rounded-DEFAULT text-primary font-body text-label-lg shrink-0"
                >
                  Back to Lobby
                </a>
              </div>
            )}
          </div>
        </section>

        {/* SECTION C: Arena Format Strip */}
        <section className="py-8 md:py-10">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <p className="font-mono text-mono-sm text-outline uppercase tracking-widest mb-3">
              ARENA FORMAT
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              <div className="h-full rounded-lg bg-surface-container-low border border-outline-variant/50 p-gutter-md flex flex-col justify-between">
                <span className="font-mono text-mono-md text-secondary tabular-nums">₹120 Cr</span>
                <span className="mt-2 font-body text-label-lg text-on-surface-variant">Virtual Purse</span>
              </div>
              <div className="h-full rounded-lg bg-surface-container-low border border-outline-variant/50 p-gutter-md flex flex-col justify-between">
                <span className="font-mono text-mono-md text-primary tabular-nums">2–10</span>
                <span className="mt-2 font-body text-label-lg text-on-surface-variant">Private Owners</span>
              </div>
              <div className="h-full rounded-lg bg-surface-container-low border border-outline-variant/50 p-gutter-md flex flex-col justify-between">
                <span className="font-mono text-mono-md text-on-surface tabular-nums">15–20</span>
                <span className="mt-2 font-body text-label-lg text-on-surface-variant">Squad · Max 8 OS</span>
              </div>
              <div className="h-full rounded-lg bg-surface-container-low border border-outline-variant/50 p-gutter-md flex flex-col justify-between">
                <span className="font-mono text-mono-md text-success tabular-nums">15s</span>
                <span className="mt-2 font-body text-label-lg text-on-surface-variant">Bid Clock Reset</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Compact Authenticated Footer */}
      <footer className="bg-surface-container-lowest border-t border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-3 shrink-0">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI"
              className="w-8 h-8 rounded-sm object-contain bg-surface-container-low border border-secondary/30 p-0.5"
            />
            <span className="font-headline text-title-md text-on-surface tracking-wide">
              AUCTION ARENA XI
            </span>
          </div>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-gutter-lg gap-y-2">
            <Link
              to="/privacy-policy"
              className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms-and-conditions"
              className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
            >
              Terms and Conditions
            </Link>
          </nav>

          <div className="flex flex-col lg:items-end gap-0.5">
            <p className="font-body text-label-sm text-outline">
              Not affiliated with BCCI, ICC, or IPL
            </p>
            <p className="font-body text-label-sm text-outline">© 2026 Auction Arena XI</p>
          </div>
        </div>
      </footer>

      <CreateRoomModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreateRoom={handleCreateRoom}
      />

      <ChangePasswordModal
        isOpen={changePwModalOpen}
        onClose={() => setChangePwModalOpen(false)}
        onChangePassword={handleChangePassword}
      />
    </div>
  );
}

export default DashboardPage;
