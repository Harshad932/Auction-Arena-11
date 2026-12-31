import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  selectCurrentUser,
  selectIsAuthenticated,
  selectIsSessionChecked,
} from '../../features/auth/authSlice';

const AUTH_PATHS = new Set(['/login', '/signup', '/register']);

export function getSafeRedirectPath(locationState, fallback = '/dashboard') {
  const from = locationState?.from;
  if (!from) return fallback;
  const pathname = typeof from === 'string' ? from : from.pathname;
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) {
    return fallback;
  }
  if (AUTH_PATHS.has(pathname)) return fallback;
  const search = typeof from === 'object' && typeof from.search === 'string' ? from.search : '';
  const hash = typeof from === 'object' && typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}

function SessionLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant">
      <span className="font-mono text-label-lg">Loading session...</span>
    </div>
  );
}

export function ProtectedRoute() {
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isSessionChecked = useSelector(selectIsSessionChecked);

  if (!isSessionChecked) {
    return <SessionLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export function GuestOnlyRoute() {
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isSessionChecked = useSelector(selectIsSessionChecked);
  const user = useSelector(selectCurrentUser);

  if (!isSessionChecked) {
    return <SessionLoadingScreen />;
  }

  if (isAuthenticated) {
    const isAdmin = user?.role === 'ADMIN';
    const fallbackPath = isAdmin ? '/admin' : '/dashboard';
    const target = getSafeRedirectPath(location.state, fallbackPath);
    if (isAdmin && target === '/dashboard') {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const location = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isSessionChecked = useSelector(selectIsSessionChecked);
  const user = useSelector(selectCurrentUser);

  if (!isSessionChecked) {
    return <SessionLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
