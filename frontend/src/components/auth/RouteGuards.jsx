import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  selectIsAuthenticated,
  selectIsSessionChecked,
} from '../../features/auth/authSlice';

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
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isSessionChecked = useSelector(selectIsSessionChecked);

  if (!isSessionChecked) {
    return <SessionLoadingScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
