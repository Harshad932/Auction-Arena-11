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

    const menuButton = byId('mobile-menu-btn');
    const mobileMenu = byId('mobile-menu');
    listen(menuButton, 'click', () => {
      const open = mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', !open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      const icon = menuButton.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = open ? 'close' : 'menu';
    });

    const joinForm = byId('join-room-form');
    const inviteInput = byId('invite-code-input');
    const joinFeedback = byId('join-feedback');
    listen(joinForm, 'submit', (event) => {
      event.preventDefault();
      if (!inviteInput?.value.trim()) {
        inviteInput?.focus();
        return;
      }
      joinFeedback?.classList.remove('hidden');
      joinFeedback?.classList.add('flex');
    });
    listen(byId('cancel-join-btn'), 'click', () => {
      joinFeedback?.classList.add('hidden');
      joinFeedback?.classList.remove('flex');
    });

    const copyButton = byId('copy-invite-btn');
    const copyLabel = byId('copy-invite-label');
    let copyTimeout;
    listen(copyButton, 'click', () => {
      navigator.clipboard?.writeText('AX-409').catch(() => {});
      if (copyLabel) copyLabel.textContent = 'Copied #AX-409!';
      window.clearTimeout(copyTimeout);
      copyTimeout = window.setTimeout(() => {
        if (copyLabel) copyLabel.textContent = 'Copy Invite Code';
      }, 1800);
    });

    const tabs = [...root.querySelectorAll('.room-state-tab')];
    const roomViews = {
      live: byId('room-view-live'),
      pending: byId('room-view-pending'),
      empty: byId('room-view-empty'),
    };
    const heroStatusText = byId('hero-status-text');
    const setRoomState = (state) => {
      Object.entries(roomViews).forEach(([key, view]) => {
        if (!view) return;
        view.classList.toggle('hidden', key !== state);
        view.classList.toggle('flex', key === state);
      });
      tabs.forEach((tab) => {
        const selected = tab.dataset.roomTab === state;
        tab.setAttribute('aria-selected', String(selected));
        tab.classList.toggle('bg-primary-container', selected);
        tab.classList.toggle('text-on-primary-container', selected);
        tab.classList.toggle('text-on-surface-variant', !selected);
      });
      if (heroStatusText) {
        heroStatusText.textContent = state === 'live'
          ? '1 ACTIVE ROOM'
          : state === 'pending'
            ? 'PENDING APPROVAL'
            : 'READY TO PLAY';
      }
    };
    tabs.forEach((tab) => listen(tab, 'click', () => setRoomState(tab.dataset.roomTab)));
    root.querySelectorAll('[data-room-switch]').forEach((button) => {
      listen(button, 'click', () => setRoomState(button.dataset.roomSwitch));
    });

    const markAllRead = byId('mark-all-read-btn');
    listen(markAllRead, 'click', () => {
      const unreadPill = byId('notif-unread-pill');
      const headerBadge = byId('header-unread-badge');
      if (unreadPill) unreadPill.textContent = '0';
      headerBadge?.classList.add('hidden');
      root.querySelectorAll('.notif-item').forEach((item) => {
        item.classList.remove('border-primary/40');
        item.classList.add('border-outline-variant/40', 'opacity-80');
      });
    });

    const requestActions = byId('join-req-actions');
    requestActions?.querySelectorAll('[data-req-action]').forEach((button) => {
      listen(button, 'click', () => {
        const accepted = button.dataset.reqAction === 'accepted';
        requestActions.replaceChildren();
        const result = document.createElement('span');
        result.className = `font-mono text-label-sm ${accepted ? 'text-success' : 'text-error'}`;
        result.textContent = accepted ? 'Approved into #AX-409' : 'Request declined';
        requestActions.append(result);
      });
    });

    const backdrop = byId('modal-backdrop');
    const modals = {
      create: byId('modal-create-room'),
      editName: byId('modal-edit-name'),
      changePw: byId('modal-change-pw'),
    };
    let modalOpener = null;
    const openModal = (key, opener) => {
      modalOpener = opener;
      Object.entries(modals).forEach(([name, modal]) => {
        if (!modal) return;
        modal.classList.toggle('hidden', name !== key);
        modal.classList.toggle('flex', name === key);
      });
      backdrop?.classList.remove('hidden');
      backdrop?.classList.add('flex');
      modals[key]?.querySelector('input, button')?.focus();
    };
    const closeModals = () => {
      backdrop?.classList.add('hidden');
      backdrop?.classList.remove('flex');
      modalOpener?.focus();
    };
    listen(byId('open-create-room-btn'), 'click', (event) => openModal('create', event.currentTarget));
    listen(byId('open-edit-name-btn'), 'click', (event) => openModal('editName', event.currentTarget));
    listen(byId('open-change-pw-btn'), 'click', (event) => openModal('changePw', event.currentTarget));
    root.querySelectorAll('[data-close-modal]').forEach((button) => {
      listen(button, 'click', closeModals);
    });
    listen(backdrop, 'click', (event) => {
      if (event.target === backdrop) closeModals();
    });
    const onEscape = (event) => {
      if (event.key === 'Escape' && backdrop && !backdrop.classList.contains('hidden')) closeModals();
    };
    window.addEventListener('keydown', onEscape);
    cleanups.push(() => window.removeEventListener('keydown', onEscape));

    listen(byId('create-room-form'), 'submit', (event) => {
      event.preventDefault();
      closeModals();
      setRoomState('live');
    });

    const editNameInput = byId('edit-name-input');
    listen(byId('edit-name-form'), 'submit', (event) => {
      event.preventDefault();
      const name = editNameInput?.value.trim();
      if (!name) {
        editNameInput?.focus();
        return;
      }
      const profileName = byId('profile-full-name');
      const headerName = byId('header-owner-name');
      const welcomeHeading = byId('welcome-heading');
      if (profileName) profileName.textContent = name;
      if (headerName) headerName.textContent = name;
      if (welcomeHeading) welcomeHeading.textContent = `WELCOME BACK, ${name.split(' ')[0].toUpperCase()}.`;
      closeModals();
    });

    const passwordForm = byId('change-pw-form');
    const passwordSaved = byId('pw-saved-msg');
    let passwordTimeout;
    listen(passwordForm, 'submit', (event) => {
      event.preventDefault();
      passwordSaved?.classList.remove('hidden');
      window.clearTimeout(passwordTimeout);
      passwordTimeout = window.setTimeout(() => {
        passwordSaved?.classList.add('hidden');
        closeModals();
      }, 900);
    });

    return () => {
      cleanups.forEach((cleanup) => cleanup());
      window.clearTimeout(copyTimeout);
      window.clearTimeout(passwordTimeout);
    };
  }, [dispatch, logoutUser, navigate]);

  return <div ref={rootRef} dangerouslySetInnerHTML={{ __html: dashboardMarkup }} />;
}

export default DashboardPage;
