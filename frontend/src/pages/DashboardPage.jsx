import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import dashboardMarkup from './dashboardMarkup.html?raw';
import { useLogoutUserMutation } from '../features/auth/authApi';
import { clearCredentials } from '../features/auth/authSlice';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

function DashboardPage() {
  const rootRef = useRef(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [logoutUser] = useLogoutUserMutation();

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
          dispatch(clearCredentials());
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
    listen(joinForm, 'submit', (event) => {
      event.preventDefault();
      const invite = inviteInput.value.trim();
      joinFeedback.classList.remove('hidden');
      joinFeedback.textContent = invite
        ? `Join request sent for ${invite} — awaiting host approval.`
        : 'Enter a room code or invite link first.';
      if (!invite) inviteInput.focus();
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
    listen(byId('open-create-room-btn'), 'click', (event) => openModal('create-room-modal', event.currentTarget));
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
    const createFeedback = byId('create-room-feedback');
    listen(createForm, 'submit', (event) => {
      event.preventDefault();
      const roomName = roomNameInput.value.trim();
      if (!roomName) return;
      createFeedback.textContent = `Private room "${roomName}" ready — invite code #AX-718.`;
      createFeedback.classList.remove('hidden');
    });

    const newPasswordInput = byId('new-pw-input');
    const confirmPasswordInput = byId('confirm-pw-input');
    const strengthBar = byId('pw-strength-bar');
    const strengthLabel = byId('pw-strength-label');
    const passwordFeedback = byId('pw-feedback');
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
    listen(byId('change-pw-form'), 'submit', (event) => {
      event.preventDefault();
      passwordFeedback.classList.remove('hidden', 'text-error', 'text-success');
      if (newPasswordInput.value.length < 8) {
        passwordFeedback.classList.add('text-error');
        passwordFeedback.textContent = 'New password must be at least 8 characters.';
        return;
      }
      if (newPasswordInput.value !== confirmPasswordInput.value) {
        passwordFeedback.classList.add('text-error');
        passwordFeedback.textContent = 'New password and confirmation do not match.';
        return;
      }
      passwordFeedback.classList.add('text-success');
      passwordFeedback.textContent = 'Password updated successfully.';
      byId('change-pw-form').reset();
      strengthBar.style.width = '0%';
      strengthLabel.textContent = 'Strength';
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      window.clearTimeout(copyTimeout);
    };
  }, [dispatch, logoutUser, navigate]);

  return <div ref={rootRef} dangerouslySetInnerHTML={{ __html: dashboardMarkup }} />;
}

export default DashboardPage;
