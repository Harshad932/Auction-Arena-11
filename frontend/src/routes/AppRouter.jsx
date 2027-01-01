import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AdminRoute, GuestOnlyRoute, ProtectedRoute } from '../components/auth/RouteGuards';
import PublicLayout from '../components/layout/PublicLayout';
import RouteSeoManager from '../components/seo/RouteSeoManager';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import NotFoundPage from '../pages/NotFoundPage';
import PrivacyPolicyPage from '../pages/PrivacyPolicyPage';
import SignUpPage from '../pages/SignUpPage';
import TermsAndConditionsPage from '../pages/TermsAndConditionsPage';

const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const HostLobbyPage = lazy(() => import('../pages/HostLobbyPage'));
const ParticipantLobbyPage = lazy(() => import('../pages/ParticipantLobbyPage'));
const AuctionStartedPage = lazy(() => import('../pages/AuctionStartedPage'));
const PlayingXiPage = lazy(() => import('../pages/PlayingXiPage'));
const FinalizedTeamsPage = lazy(() => import('../pages/FinalizedTeamsPage'));
const AiEvaluatingPage = lazy(() => import('../pages/AiEvaluatingPage'));
const AdminLayout = lazy(() => import('../components/layout/AdminLayout'));
const AdminOverviewPage = lazy(() => import('../pages/admin/AdminOverviewPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminPlayersPage = lazy(() => import('../pages/admin/AdminPlayersPage'));
const AdminRoomsPage = lazy(() => import('../pages/admin/AdminRoomsPage'));
const AdminAiPage = lazy(() => import('../pages/admin/AdminAiPage'));
const AdminHealthPage = lazy(() => import('../pages/admin/AdminHealthPage'));

function ScrollManager() {
  const { pathname, hash, key } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      let cancelled = false;
      let attempts = 0;

      const scrollToTarget = () => {
        if (cancelled) return;
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (attempts < 10) {
          attempts += 1;
          window.requestAnimationFrame(scrollToTarget);
        }
      };

      window.requestAnimationFrame(scrollToTarget);
      return () => {
        cancelled = true;
      };
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [pathname, hash, key]);

  return null;
}

function AppRouter() {
  return (
    <>
      <ScrollManager />
      <RouteSeoManager />
      <Routes>
        {/* Public / unauthenticated pages sharing the public header and footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
          <Route path="/terms" element={<TermsAndConditionsPage />} />

          {/* Guest-only auth pages redirect straight to /dashboard when a session is active */}
          <Route element={<GuestOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/register" element={<SignUpPage />} />
          </Route>
        </Route>

        {/* Protected authenticated routes */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/dashboard"
            element={
              <Suspense fallback={<div className="min-h-screen bg-surface-dim" aria-label="Loading dashboard" />}>
                <DashboardPage />
              </Suspense>
            }
          />
          <Route
            path="/lobby"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading host lobby" />}>
                <HostLobbyPage />
              </Suspense>
            }
          />
          <Route
            path="/lobby/host"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading host lobby" />}>
                <HostLobbyPage />
              </Suspense>
            }
          />
          <Route
            path="/lobby/participant"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading participant lobby" />}>
                <ParticipantLobbyPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading host lobby" />}>
                <HostLobbyPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode/participant"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading participant lobby" />}>
                <ParticipantLobbyPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode/auction"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#050912]" aria-label="Loading auction" />}>
                <AuctionStartedPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode/playing-xi"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#0b1220]" aria-label="Loading Playing XI selection" />}>
                <PlayingXiPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode/finalized"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#0b1220]" aria-label="Loading finalized teams" />}>
                <FinalizedTeamsPage />
              </Suspense>
            }
          />
          <Route
            path="/rooms/:roomCode/evaluating"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#0b1220]" aria-label="Loading AI evaluation" />}>
                <AiEvaluatingPage />
              </Suspense>
            }
          />
        </Route>

        {/* Admin Control Center (strictly ADMIN role, lazy-loaded separately) */}
        <Route element={<AdminRoute />}>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#060b14]" aria-label="Loading admin panel" />}>
                <AdminLayout />
              </Suspense>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="players" element={<AdminPlayersPage />} />
            <Route path="rooms" element={<AdminRoomsPage />} />
            <Route path="ai/config" element={<AdminAiPage />} />
            <Route path="system/health" element={<AdminHealthPage />} />
          </Route>
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}

export default AppRouter;
