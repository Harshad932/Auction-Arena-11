import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const VISITOR_STORAGE_KEY = 'aa11_vid';
const baseUrl = import.meta.env.DEV
  ? '/api/v1'
  : import.meta.env.VITE_API_BASE_URL || '/api/v1';

function getOrCreateVisitorId() {
  try {
    let existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!existing || existing.length < 8) {
      existing =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(VISITOR_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return '';
  }
}

export default function PageViewTracker() {
  const { pathname } = useLocation();
  const lastTrackedRef = useRef('');

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    if (lastTrackedRef.current === pathname) return;
    lastTrackedRef.current = pathname;

    const visitorId = getOrCreateVisitorId();
    const payload = JSON.stringify({ path: pathname, visitorId });

    fetch(`${baseUrl}/analytics/pageview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Never disturb user navigation if analytics fails
    });
  }, [pathname]);

  return null;
}
