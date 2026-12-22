import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import PrivacyPolicyPage from '../pages/PrivacyPolicyPage';
import SignUpPage from '../pages/SignUpPage';
import TermsAndConditionsPage from '../pages/TermsAndConditionsPage';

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
      <Routes>
        {/* Public / unauthenticated pages sharing the public header and footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/register" element={<SignUpPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
          <Route path="/terms" element={<TermsAndConditionsPage />} />
        </Route>

        {/* Future authenticated routes (dashboard, rooms, franchise, live auction) go here with their own layout */}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default AppRouter;
