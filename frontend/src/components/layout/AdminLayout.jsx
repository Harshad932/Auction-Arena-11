import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { clearCredentials, selectCurrentUser } from '../../features/auth/authSlice';
import { useLogoutUserMutation } from '../../features/auth/authApi';
import { baseApi } from '../../services/api/baseApi';
import { disconnectSocket } from '../../services/socket/socketClient';

const NAV_ITEMS = [
  { to: '/admin', label: 'Analytics', icon: 'monitoring', end: true },
  { to: '/admin/users', label: 'Users', icon: 'group' },
  { to: '/admin/players', label: 'Players', icon: 'sports_cricket' },
  { to: '/admin/rooms', label: 'Rooms', icon: 'gavel' },
  { to: '/admin/ai/config', label: 'AI Monitor', icon: 'auto_awesome' },
  { to: '/admin/system/health', label: 'System Health', icon: 'health_and_safety' },
];

export default function AdminLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(selectCurrentUser);
  const [logoutUser] = useLogoutUserMutation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // Clear local session regardless
    }
    disconnectSocket();
    dispatch(clearCredentials());
    dispatch(baseApi.util.resetApiState());
    navigate('/login', { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-sky-500/15 text-sky-300 border border-sky-400/40'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border border-transparent'
    }`;

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#08101e] sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI"
            className="w-9 h-9 rounded-lg object-contain bg-slate-900 border border-amber-400/35 p-0.5"
          />
          <div>
            <div className="font-headline text-base tracking-tight leading-tight text-white">
              AA11 ADMIN
            </div>
            <div className="text-[11px] font-mono text-amber-300/90 uppercase tracking-wider">
              Control Center
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto" aria-label="Admin Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/80 flex flex-col gap-2">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            Player Dashboard
          </Link>
          <div className="px-3 py-2 rounded-lg bg-slate-900/80 border border-slate-800">
            <div className="text-xs font-semibold text-white truncate">@{user?.username}</div>
            <div className="text-[11px] text-amber-300/90 font-mono">ADMINISTRATOR</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/35 hover:bg-rose-500/25 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-64 max-w-[80vw] bg-[#08101e] border-r border-slate-800 flex flex-col h-full p-4 gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="font-headline text-base text-white">AA11 ADMIN</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 text-slate-200 grid place-items-center"
                aria-label="Close menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <nav className="flex-1 flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/35"
            >
              Sign Out
            </button>
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-40 h-14 px-4 flex items-center justify-between bg-[#08101e]/95 backdrop-blur border-b border-slate-800">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 rounded-lg bg-slate-800/80 border border-slate-700 grid place-items-center"
            aria-label="Open admin menu"
          >
            <span className="material-symbols-outlined text-[20px]">menu</span>
          </button>
          <span className="font-headline text-sm tracking-wide text-white">AA11 ADMIN</span>
          <Link to="/dashboard" className="text-xs font-mono text-sky-300">
            Dashboard
          </Link>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
