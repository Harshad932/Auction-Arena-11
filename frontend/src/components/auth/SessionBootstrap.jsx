import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { clearCredentials } from '../../features/auth/authSlice';
import { baseApi, runSingleRefresh } from '../../services/api/baseApi';
import { disconnectSocket, setSocketAuthRefresher, socket } from '../../services/socket/socketClient';

export const AUTH_NOTICE_STORAGE_KEY = 'aa11_auth_notice';

function SessionBootstrap({ children }) {
  const dispatch = useDispatch();
  const hasBootstrappedRef = useRef(false);

  useEffect(() => {
    setSocketAuthRefresher(async () => {
      const payload = await runSingleRefresh(dispatch);
      return payload?.accessToken || null;
    });
    return () => setSocketAuthRefresher(null);
  }, [dispatch]);

  useEffect(() => {
    const handleLoggedOutElsewhere = (payload) => {
      try {
        window.sessionStorage.setItem(
          AUTH_NOTICE_STORAGE_KEY,
          payload?.message || 'You were signed out because your account logged in on another device.'
        );
      } catch {
        // Ignore storage errors (private mode, etc.).
      }
      disconnectSocket();
      dispatch(clearCredentials());
      dispatch(baseApi.util.resetApiState());
    };

    socket.on('auth:loggedOutElsewhere', handleLoggedOutElsewhere);
    return () => {
      socket.off('auth:loggedOutElsewhere', handleLoggedOutElsewhere);
    };
  }, [dispatch]);

  useEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;

    runSingleRefresh(dispatch).then((payload) => {
      if (!payload?.accessToken || !payload?.user) {
        disconnectSocket();
        dispatch(clearCredentials());
      }
    });
  }, [dispatch]);

  return children;
}

export default SessionBootstrap;
