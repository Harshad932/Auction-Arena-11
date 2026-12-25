import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dashboardMarkup from './dashboardMarkup.html?raw';
import { useLogoutUserMutation } from '../features/auth/authApi';
import { clearCredentials, selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import { useChangePasswordMutation, useGetMyProfileQuery } from '../features/users/usersApi';
import {
  useCancelJoinRequestMutation,
  useCreateJoinRequestMutation,
  useCreateRoomMutation,
  useGetCurrentRoomQuery,
  useGetMyPendingJoinRequestQuery,
} from '../features/rooms/roomsApi';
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

function getGreetingName(fullName, username) {
  const source = (fullName || username || '').trim();
  if (!source) return '';
  return source.split(/\s+/)[0].toUpperCase();
}

function DashboardPage() {
  const rootRef = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currentUser = useSelector(selectCurrentUser);
  const accessToken = useSelector(selectAccessToken);
  const [logoutUser] = useLogoutUserMutation();
  const [changePassword] = useChangePasswordMutation();
  const changePasswordRef = useRef(changePassword);
  changePasswordRef.current = changePassword;
  const [createRoom] = useCreateRoomMutation();
  const createRoomRef = useRef(createRoom);
  createRoomRef.current = createRoom;
  const [createJoinRequest] = useCreateJoinRequestMutation();
  const createJoinRequestRef = useRef(createJoinRequest);
  createJoinRequestRef.current = createJoinRequest;
  const [cancelJoinRequest] = useCancelJoinRequestMutation();
  const cancelJoinRequestRef = useRef(cancelJoinRequest);
  cancelJoinRequestRef.current = cancelJoinRequest;

  const { data: profileResponse } = useGetMyProfileQuery();
  const profile = profileResponse?.data?.user || currentUser;

  const { data: currentRoomResponse } = useGetCurrentRoomQuery();
  const activeRoom = currentRoomResponse?.data?.room || null;
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;

  const { data: pendingReqResponse, refetch: refetchPendingRequest } = useGetMyPendingJoinRequestQuery(
    undefined,
    { pollingInterval: 4000 }
  );
  const pendingJoinRequest = pendingReqResponse?.data?.request || null;
  const pendingJoinRequestRef = useRef(pendingJoinRequest);
  pendingJoinRequestRef.current = pendingJoinRequest;

  const [rejectedNotice, setRejectedNotice] = useState(null);
  const setRejectedNoticeRef = useRef(setRejectedNotice);
  setRejectedNoticeRef.current = setRejectedNotice;

  useHomepageMotion(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Dashboard';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !profile) return;

    const fullName = (profile.fullName || '').trim();
    const username = (profile.username || '').trim();
    const displayName = fullName || username || 'Player';
    const initials = getInitials(fullName, username);
    const handle = username ? `@${username}` : '—';
    const email = profile.email || '—';
    const memberSince = formatMemberSince(profile.createdAt);
    const greetingName = getGreetingName(fullName, username);

    root.querySelectorAll('[data-profile-initials]').forEach((el) => {
      el.textContent = initials;
    });
    root.querySelectorAll('[data-profile-name]').forEach((el) => {
      el.textContent = displayName;
    });
    root.querySelectorAll('[data-profile-username]').forEach((el) => {
      el.textContent = handle;
    });
    root.querySelectorAll('[data-profile-email]').forEach((el) => {
      el.textContent = email;
    });
    root.querySelectorAll('[data-profile-since]').forEach((el) => {
      el.textContent = memberSince;
    });
    root.querySelectorAll('[data-profile-greeting]').forEach((el) => {
      el.textContent = greetingName
        ? `READY TO OWN THE NIGHT, ${greetingName}?`
        : 'READY TO OWN THE NIGHT?';
    });
  }, [profile]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const handleRequestAccepted = (payload) => {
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
    };

    sock.on('room:requestAccepted', handleRequestAccepted);
    sock.on('room:requestRejected', handleRequestRejected);

    return () => {
      sock.off('room:requestAccepted', handleRequestAccepted);
      sock.off('room:requestRejected', handleRequestRejected);
    };
  }, [accessToken, navigate, refetchPendingRequest]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const hasActiveRoom = Boolean(activeRoom);
    const roomTargetPath = activeRoom
      ? activeRoom.status === 'EVALUATING'
        ? `/rooms/${activeRoom.roomCode}/evaluating`
        : activeRoom.status === 'COMPLETED'
          ? `/rooms/${activeRoom.roomCode}/playing-xi`
          : activeRoom.status === 'LIVE' || activeRoom.status === 'PAUSED'
            ? `/rooms/${activeRoom.roomCode}/auction`
            : activeRoom.role === 'HOST'
              ? `/rooms/${activeRoom.roomCode}`
              : `/rooms/${activeRoom.roomCode}/participant`
      : '/dashboard';
    const roomLinkLabel = activeRoom
      ? activeRoom.status === 'EVALUATING'
        ? 'Return to AI evaluation'
        : activeRoom.status === 'COMPLETED'
          ? 'Return to Playing XI'
          : activeRoom.status === 'LIVE' || activeRoom.status === 'PAUSED'
            ? 'Return to live auction'
            : 'Return to room'
      : 'Return to room';
    const createBtn = root.querySelector('#open-create-room-btn');
    const joinBtn = root.querySelector('#join-room-submit-btn');
    const inviteInput = root.querySelector('#invite-code-input');
    const createNote = root.querySelector('#create-room-active-note');
    const joinNote = root.querySelector('#join-active-note');

    if (createBtn) {
      createBtn.disabled = hasActiveRoom;
      createBtn.setAttribute('aria-disabled', String(hasActiveRoom));
      createBtn.title = hasActiveRoom
        ? `Already in #${activeRoom.roomCode}. Close or leave it first.`
        : '';
    }
    if (joinBtn) {
      joinBtn.disabled = hasActiveRoom;
      joinBtn.setAttribute('aria-disabled', String(hasActiveRoom));
      joinBtn.title = hasActiveRoom
        ? `Already in #${activeRoom.roomCode}. Close or leave it first.`
        : '';
    }
    if (inviteInput) {
      inviteInput.disabled = hasActiveRoom;
    }

    const renderActiveRoomNote = (el, linkClass) => {
      if (!el) return;
      el.replaceChildren();
      if (!hasActiveRoom) {
        el.classList.add('hidden');
        return;
      }
      el.classList.remove('hidden');
      const text = document.createTextNode(
        `Already in #${activeRoom.roomCode} (${activeRoom.roomName}). `
      );
      const link = document.createElement('a');
      link.href = roomTargetPath;
      link.textContent = roomLinkLabel;
      link.className = `underline font-semibold ${linkClass}`;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        navigate(roomTargetPath);
      });
      el.append(text, link);
    };

    renderActiveRoomNote(createNote, 'text-primary hover:text-on-surface');
    renderActiveRoomNote(joinNote, 'text-secondary hover:text-on-surface');

    // Show pending join request or rejection feedback cleanly without stale Cancel button
    const joinFeedback = root.querySelector('#join-feedback');
    if (!hasActiveRoom && joinFeedback) {
      if (pendingJoinRequest && !rejectedNotice) {
        joinFeedback.replaceChildren();
        joinFeedback.classList.remove('hidden', 'text-error', 'text-success');
        joinFeedback.classList.add('text-secondary');
        const msg = document.createTextNode(
          `Request pending for #${pendingJoinRequest.roomCode} (${pendingJoinRequest.roomName}) — waiting for host approval. `
        );
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.className = 'underline font-semibold text-error hover:text-on-surface';
        cancelBtn.addEventListener('click', async () => {
          try {
            await cancelJoinRequestRef.current(pendingJoinRequest.id).unwrap();
            joinFeedback.replaceChildren();
            joinFeedback.classList.add('hidden');
          } catch (err) {
            const errorMsg = err?.data?.message || 'Unable to cancel join request.';
            joinFeedback.classList.remove('hidden', 'text-secondary', 'text-success');
            joinFeedback.classList.add('text-error');
            joinFeedback.textContent = errorMsg;
            refetchPendingRequest();
          }
        });
        joinFeedback.append(msg, cancelBtn);
      } else if (rejectedNotice) {
        joinFeedback.replaceChildren();
        joinFeedback.classList.remove('hidden', 'text-secondary', 'text-success');
        joinFeedback.classList.add('text-error');
        joinFeedback.textContent = rejectedNotice;
      } else if (!pendingJoinRequest) {
        const hasCancelButton = Boolean(joinFeedback.querySelector('button'));
        if (hasCancelButton) {
          joinFeedback.replaceChildren();
          joinFeedback.classList.add('hidden');
        }
      }
    }
  }, [activeRoom, navigate, pendingJoinRequest, rejectedNotice, refetchPendingRequest]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const cleanups = [];
    const listen = (element, eventName, handler) => {
      if (!element) return;
      element.addEventListener(eventName, handler);
      cleanups.push(() => element.removeEventListener(eventName, handler));
    };
    const byId = (id) => root.querySelector(`#${id}`);

    root.querySelectorAll('a[href="/login"]').forEach((link) => {
      listen(link, 'click', async (event) => {
        event.preventDefault();
        try {
          await logoutUser().unwrap();
        } catch {
          // Clear the local session even when the server is unreachable.
        } finally {
          disconnectSocket();
          dispatch(clearCredentials());
          dispatch(baseApi.util.invalidateTags(['Room', 'User']));
          navigate('/login', { replace: true });
        }
      });
    });

    const mobileMenuButton = byId('mobile-menu-btn');
    const mobileMenu = byId('mobile-menu');
    listen(mobileMenuButton, 'click', () => {
      const open = mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', !open);
      mobileMenuButton.setAttribute('aria-expanded', String(open));
      mobileMenuButton.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });

    const notificationsButton = byId('notifications-btn');
    const notificationsPanel = byId('notifications-panel');
    const profileButton = byId('profile-menu-btn');
    const profileDropdown = byId('profile-dropdown');
    const closeDropdowns = () => {
      notificationsPanel?.classList.add('hidden');
      notificationsButton?.setAttribute('aria-expanded', 'false');
      profileDropdown?.classList.add('hidden');
      profileButton?.setAttribute('aria-expanded', 'false');
    };
    listen(notificationsButton, 'click', (event) => {
      event.stopPropagation();
      const shouldOpen = notificationsPanel.classList.contains('hidden');
      closeDropdowns();
      if (shouldOpen) {
        notificationsPanel.classList.remove('hidden');
        notificationsButton.setAttribute('aria-expanded', 'true');
      }
    });
    listen(profileButton, 'click', (event) => {
      event.stopPropagation();
      const shouldOpen = profileDropdown.classList.contains('hidden');
      closeDropdowns();
      if (shouldOpen) {
        profileDropdown.classList.remove('hidden');
        profileButton.setAttribute('aria-expanded', 'true');
      }
    });
    const handleOutsideClick = (event) => {
      if (!notificationsPanel?.contains(event.target) && !notificationsButton?.contains(event.target)) {
        notificationsPanel?.classList.add('hidden');
        notificationsButton?.setAttribute('aria-expanded', 'false');
      }
      if (!profileDropdown?.contains(event.target) && !profileButton?.contains(event.target)) {
        profileDropdown?.classList.add('hidden');
        profileButton?.setAttribute('aria-expanded', 'false');
      }
    };
    document.addEventListener('click', handleOutsideClick);
    cleanups.push(() => document.removeEventListener('click', handleOutsideClick));

    const unreadBadge = byId('notif-badge');
    const panelCount = byId('notif-panel-count');
    const updateUnreadCount = (count) => {
      if (unreadBadge) {
        unreadBadge.textContent = String(count);
        unreadBadge.classList.toggle('hidden', count <= 0);
      }
      if (panelCount) panelCount.textContent = count > 0 ? `${count} unread` : 'All caught up';
    };
    listen(byId('mark-all-read-btn'), 'click', () => {
      root.querySelectorAll('#notifications-list [data-unread="true"]').forEach((item) => {
        item.setAttribute('data-unread', 'false');
        item.classList.remove('bg-secondary/5');
      });
      updateUnreadCount(0);
    });

    const resolveJoinRequest = (accepted) => {
      const actions = byId('notif-join-actions');
      if (actions) {
        actions.replaceChildren();
        const result = document.createElement('span');
        result.className = `font-body text-label-md ${accepted ? 'text-success' : 'text-error'}`;
        result.textContent = accepted ? 'Accepted into #AX-409' : 'Request declined';
        actions.append(result);
      }
      const stripText = byId('host-strip-text');
      const stripButtons = byId('host-strip-buttons');
      if (stripText) {
        stripText.textContent = accepted
          ? 'Rohan Kulkarni joined #AX-409.'
          : 'Rohan Kulkarni request declined.';
      }
      stripButtons?.classList.add('hidden');
    };
    root.querySelectorAll('[data-action="accept-notif"], [data-action="accept-strip"]').forEach((button) => {
      listen(button, 'click', () => resolveJoinRequest(true));
    });
    root.querySelectorAll('[data-action="reject-notif"], [data-action="reject-strip"]').forEach((button) => {
      listen(button, 'click', () => resolveJoinRequest(false));
    });

    const roomTabs = [...root.querySelectorAll('.room-tab')];
    const roomPanels = {
      live: byId('room-panel-live'),
      pending: byId('room-panel-pending'),
      empty: byId('room-panel-empty'),
    };
    const switchRoomTab = (state) => {
      roomTabs.forEach((tab) => {
        const active = tab.dataset.roomTab === state;
        tab.setAttribute('aria-selected', String(active));
        tab.classList.toggle('bg-primary-container', active);
        tab.classList.toggle('text-on-primary-container', active);
        tab.classList.toggle('text-on-surface-variant', !active);
      });
      Object.entries(roomPanels).forEach(([key, panel]) => {
        panel?.classList.toggle('hidden', key !== state);
      });
    };
    roomTabs.forEach((tab) => listen(tab, 'click', () => switchRoomTab(tab.dataset.roomTab)));
    listen(byId('cancel-request-btn'), 'click', () => switchRoomTab('empty'));

    const joinForm = byId('join-room-form');
    const inviteInput = byId('invite-code-input');
    const joinFeedback = byId('join-feedback');
    const joinSubmitBtn = byId('join-room-submit-btn');
    let isRequestingJoin = false;
    listen(joinForm, 'submit', async (event) => {
      event.preventDefault();
      if (activeRoomRef.current || isRequestingJoin) return;
      const roomCode = (inviteInput?.value || '').trim();
      if (!joinFeedback) return;

      joinFeedback.classList.remove('hidden', 'text-error', 'text-success', 'text-secondary');
      if (!roomCode) {
        joinFeedback.classList.add('text-error');
        joinFeedback.textContent = 'Enter a room code first (e.g. AX-718).';
        inviteInput?.focus();
        return;
      }

      isRequestingJoin = true;
      setRejectedNoticeRef.current(null);
      if (joinSubmitBtn) joinSubmitBtn.disabled = true;

      try {
        const res = await createJoinRequestRef.current({ roomCode }).unwrap();
        const reqData = res?.data?.request;
        joinFeedback.classList.add('text-secondary');
        joinFeedback.textContent = reqData?.roomCode
          ? `Join request sent for #${reqData.roomCode} (${reqData.roomName}) — waiting for host approval.`
          : 'Join request sent — waiting for host approval.';
        if (inviteInput) inviteInput.value = '';
      } catch (err) {
        const msg =
          err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to send join request right now.';
        joinFeedback.classList.add('text-error');
        joinFeedback.textContent = msg;
      } finally {
        isRequestingJoin = false;
        if (joinSubmitBtn && !activeRoomRef.current) joinSubmitBtn.disabled = false;
      }
    });

    const copyLabel = byId('copy-invite-label');
    let copyTimeout;
    listen(byId('copy-invite-btn'), 'click', () => {
      navigator.clipboard?.writeText('#AX-409').catch(() => {});
      if (copyLabel) copyLabel.textContent = 'Copied #AX-409!';
      window.clearTimeout(copyTimeout);
      copyTimeout = window.setTimeout(() => {
        if (copyLabel) copyLabel.textContent = 'Copy Invite Code';
      }, 2000);
    });

    const modals = {
      'create-room-modal': byId('create-room-modal'),
      'change-pw-modal': byId('change-pw-modal'),
    };
    let modalOpener = null;
    const closeModal = (id) => {
      modals[id]?.classList.add('hidden');
      modalOpener?.focus();
    };
    const openModal = (id, opener) => {
      closeDropdowns();
      modalOpener = opener;
      modals[id]?.classList.remove('hidden');
      modals[id]?.querySelector('input, button')?.focus();
    };
    listen(byId('open-create-room-btn'), 'click', (event) => {
      if (activeRoomRef.current) return;
      openModal('create-room-modal', event.currentTarget);
    });
    listen(byId('open-change-pw-btn'), 'click', (event) => openModal('change-pw-modal', event.currentTarget));
    root.querySelectorAll('[data-close-modal]').forEach((button) => {
      listen(button, 'click', () => closeModal(button.dataset.closeModal));
    });
    Object.entries(modals).forEach(([id, modal]) => {
      listen(modal, 'click', (event) => {
        if (event.target === modal) closeModal(id);
      });
    });
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return;
      closeDropdowns();
      Object.entries(modals).forEach(([id, modal]) => {
        if (modal && !modal.classList.contains('hidden')) closeModal(id);
      });
    };
    window.addEventListener('keydown', handleEscape);
    cleanups.push(() => window.removeEventListener('keydown', handleEscape));

    const createForm = byId('create-room-form');
    const roomNameInput = byId('room-name-input');
    const franchiseNameInput = byId('franchise-name-input');
    const franchiseAbbrInput = byId('franchise-abbr-input');
    const hostColourInput = byId('host-colour-input');
    const hostPreviewCard = byId('host-franchise-preview');
    const hostPreviewAbbr = byId('host-preview-abbr');
    const hostPreviewName = byId('host-preview-name');
    const hostPreviewDot = byId('host-preview-dot');
    const hostPreviewColourName = byId('host-preview-colour-name');
    const colourSwatches = [...root.querySelectorAll('.host-colour-swatch')];
    const createFeedback = byId('create-room-feedback');

    let isAbbrManuallyEdited = false;
    let selectedColour = hostColourInput?.value || '#1E90FF';
    let selectedColourName = 'Electric Blue';

    const hexToRgba = (hex, alpha) => {
      const normalized = hex.replace('#', '');
      const r = Number.parseInt(normalized.slice(0, 2), 16);
      const g = Number.parseInt(normalized.slice(2, 4), 16);
      const b = Number.parseInt(normalized.slice(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const generateAbbreviation = (name) => {
      const words = name
        .replace(/[^A-Za-z0-9\s]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (words.length === 0) return '';
      if (words.length >= 2) {
        return words
          .slice(0, 4)
          .map((w) => w[0])
          .join('')
          .toUpperCase();
      }
      return words[0].slice(0, 3).toUpperCase();
    };

    const updateHostPreview = () => {
      const name = franchiseNameInput?.value.trim() || '';
      const abbr = (franchiseAbbrInput?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (hostPreviewName) hostPreviewName.textContent = name || 'Your Franchise Name';
      if (hostPreviewAbbr) {
        hostPreviewAbbr.textContent = abbr || 'XI';
        hostPreviewAbbr.style.backgroundColor = hexToRgba(selectedColour, 0.22);
        hostPreviewAbbr.style.borderColor = hexToRgba(selectedColour, 0.78);
      }
      if (hostPreviewDot) hostPreviewDot.style.backgroundColor = selectedColour;
      if (hostPreviewColourName) hostPreviewColourName.textContent = selectedColourName;
      if (hostPreviewCard) {
        hostPreviewCard.style.borderColor = hexToRgba(selectedColour, 0.58);
        hostPreviewCard.style.background = `linear-gradient(135deg, ${hexToRgba(selectedColour, 0.16)}, rgba(15, 23, 42, 0.74))`;
      }
    };

    const selectHostColour = (hex, name) => {
      selectedColour = hex;
      selectedColourName = name || hex;
      if (hostColourInput) hostColourInput.value = hex;

      colourSwatches.forEach((btn) => {
        const isSelected = btn.dataset.teamColour === hex;
        btn.setAttribute('aria-checked', String(isSelected));
        btn.querySelector('.swatch-check')?.classList.toggle('hidden', !isSelected);
        if (isSelected) {
          btn.style.borderColor = hex;
          btn.style.boxShadow = `0 0 0 1px ${hex}, 0 0 14px ${hexToRgba(hex, 0.35)}`;
          btn.classList.add('text-on-surface', 'bg-surface-container/70');
          btn.classList.remove('text-on-surface-variant', 'bg-surface-container/50', 'border-outline-variant/60');
        } else {
          btn.style.borderColor = '';
          btn.style.boxShadow = '';
          btn.classList.remove('text-on-surface', 'bg-surface-container/70');
          btn.classList.add('text-on-surface-variant', 'bg-surface-container/50', 'border-outline-variant/60');
        }
      });

      updateHostPreview();
    };

    colourSwatches.forEach((btn) => {
      listen(btn, 'click', () => {
        selectHostColour(btn.dataset.teamColour, btn.dataset.colourName);
      });
    });

    listen(franchiseNameInput, 'input', () => {
      if (!isAbbrManuallyEdited && franchiseAbbrInput) {
        franchiseAbbrInput.value = generateAbbreviation(franchiseNameInput.value);
      }
      updateHostPreview();
    });

    listen(franchiseAbbrInput, 'input', () => {
      const cleaned = franchiseAbbrInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      franchiseAbbrInput.value = cleaned;
      isAbbrManuallyEdited = cleaned.length > 0;
      updateHostPreview();
    });

    const createRoomSubmitBtn = byId('create-room-submit-btn');
    const createRoomSubmitLabel = byId('create-room-submit-label');
    let isCreatingRoom = false;

    listen(createForm, 'submit', async (event) => {
      event.preventDefault();
      if (!createFeedback || isCreatingRoom) return;

      const roomName = roomNameInput?.value.trim() || '';
      const franchiseName = franchiseNameInput?.value.trim() || '';
      const abbreviation = (franchiseAbbrInput?.value || '').trim().toUpperCase();

      createFeedback.classList.remove('hidden', 'text-error', 'text-success');

      if (!roomName) {
        createFeedback.classList.add('text-error');
        createFeedback.textContent = 'Please enter a room name.';
        roomNameInput?.focus();
        return;
      }
      if (!franchiseName) {
        createFeedback.classList.add('text-error');
        createFeedback.textContent = 'Please enter your franchise name.';
        franchiseNameInput?.focus();
        return;
      }
      if (abbreviation.length < 2 || abbreviation.length > 4) {
        createFeedback.classList.add('text-error');
        createFeedback.textContent = 'Abbreviation must be 2 to 4 letters or numbers.';
        franchiseAbbrInput?.focus();
        return;
      }
      if (!selectedColour) {
        createFeedback.classList.add('text-error');
        createFeedback.textContent = 'Please choose a team colour for your franchise.';
        return;
      }

      isCreatingRoom = true;
      createFeedback.classList.add('hidden');
      if (createRoomSubmitBtn) createRoomSubmitBtn.disabled = true;
      if (createRoomSubmitLabel) createRoomSubmitLabel.textContent = 'Launching Room...';

      try {
        const response = await createRoomRef.current({
          roomName,
          franchiseName,
          abbreviation,
          teamColour: selectedColour,
        }).unwrap();

        const createdRoom = response?.data?.room;
        if (createdRoom?.roomCode) {
          closeModal('create-room-modal');
          navigate(`/rooms/${createdRoom.roomCode}`);
        } else {
          createFeedback.classList.remove('hidden');
          createFeedback.classList.add('text-error');
          createFeedback.textContent = 'Room was created, but no room code was returned.';
        }
      } catch (err) {
        const errorMessage =
          err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to create room right now. Please try again.';
        createFeedback.classList.remove('hidden');
        createFeedback.classList.add('text-error');
        createFeedback.textContent = errorMessage;
      } finally {
        isCreatingRoom = false;
        if (createRoomSubmitBtn) createRoomSubmitBtn.disabled = false;
        if (createRoomSubmitLabel) createRoomSubmitLabel.textContent = 'Launch Private Room';
      }
    });

    const currentPasswordInput = byId('current-pw-input');
    const newPasswordInput = byId('new-pw-input');
    const confirmPasswordInput = byId('confirm-pw-input');
    const strengthBar = byId('pw-strength-bar');
    const strengthLabel = byId('pw-strength-label');
    const passwordFeedback = byId('pw-feedback');
    const changePasswordForm = byId('change-pw-form');
    const changePasswordSubmitBtn = byId('change-pw-submit-btn');
    const changePasswordSubmitLabel = byId('change-pw-submit-label');

    const resetPasswordFeedback = () => {
      if (!passwordFeedback) return;
      passwordFeedback.classList.add('hidden');
      passwordFeedback.classList.remove('text-error', 'text-success');
      passwordFeedback.textContent = '';
    };

    const showPasswordFeedback = (message, isError = true) => {
      if (!passwordFeedback) return;
      passwordFeedback.classList.remove('hidden', 'text-error', 'text-success');
      passwordFeedback.classList.add(isError ? 'text-error' : 'text-success');
      passwordFeedback.textContent = message;
    };

    listen(byId('open-change-pw-btn'), 'click', resetPasswordFeedback);

    listen(newPasswordInput, 'input', () => {
      const value = newPasswordInput.value;
      const score = Number(value.length >= 8)
        + Number(/[A-Z]/.test(value) && /[a-z]/.test(value))
        + Number(/[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value));
      if (!value) {
        strengthBar.style.width = '0%';
        strengthLabel.textContent = 'Strength';
      } else if (score <= 1) {
        strengthBar.style.width = '33%';
        strengthBar.className = 'h-full bg-error transition-all duration-state-change';
        strengthLabel.textContent = 'Weak';
      } else if (score === 2) {
        strengthBar.style.width = '66%';
        strengthBar.className = 'h-full bg-secondary transition-all duration-state-change';
        strengthLabel.textContent = 'Good';
      } else {
        strengthBar.style.width = '100%';
        strengthBar.className = 'h-full bg-success transition-all duration-state-change';
        strengthLabel.textContent = 'Strong';
      }
    });

    let isUpdatingPassword = false;
    listen(changePasswordForm, 'submit', async (event) => {
      event.preventDefault();
      if (isUpdatingPassword) return;

      const currentPassword = currentPasswordInput?.value || '';
      const newPassword = newPasswordInput?.value || '';
      const confirmPassword = confirmPasswordInput?.value || '';

      if (!currentPassword) {
        showPasswordFeedback('Please enter your current password.');
        currentPasswordInput?.focus();
        return;
      }
      if (newPassword.length < 8) {
        showPasswordFeedback('New password must be at least 8 characters.');
        newPasswordInput?.focus();
        return;
      }
      if (newPassword === currentPassword) {
        showPasswordFeedback('New password cannot be the same as your current password.');
        newPasswordInput?.focus();
        return;
      }
      if (newPassword !== confirmPassword) {
        showPasswordFeedback('New password and confirmation do not match.');
        confirmPasswordInput?.focus();
        return;
      }

      isUpdatingPassword = true;
      resetPasswordFeedback();
      if (changePasswordSubmitBtn) changePasswordSubmitBtn.disabled = true;
      if (changePasswordSubmitLabel) changePasswordSubmitLabel.textContent = 'Updating Password...';

      try {
        const result = await changePasswordRef.current({
          currentPassword,
          newPassword,
          confirmPassword,
        }).unwrap();

        showPasswordFeedback(result?.message || 'Password updated successfully.', false);
        changePasswordForm?.reset();
        if (strengthBar) {
          strengthBar.style.width = '0%';
          strengthBar.className = 'h-full w-0 bg-primary-container transition-all duration-state-change';
        }
        if (strengthLabel) strengthLabel.textContent = 'Strength';
      } catch (err) {
        const errorMessage =
          err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to update password right now. Please try again.';
        showPasswordFeedback(errorMessage, true);
      } finally {
        isUpdatingPassword = false;
        if (changePasswordSubmitBtn) changePasswordSubmitBtn.disabled = false;
        if (changePasswordSubmitLabel) changePasswordSubmitLabel.textContent = 'Update Password';
      }
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      window.clearTimeout(copyTimeout);
    };
  }, [dispatch, logoutUser, navigate]);

  return <div ref={rootRef} dangerouslySetInnerHTML={{ __html: dashboardMarkup }} />;
}

export default DashboardPage;
