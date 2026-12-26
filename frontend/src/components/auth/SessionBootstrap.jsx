import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { clearCredentials } from '../../features/auth/authSlice';
import { runSingleRefresh } from '../../services/api/baseApi';
import { disconnectSocket } from '../../services/socket/socketClient';

function SessionBootstrap({ children }) {
  const dispatch = useDispatch();
  const hasBootstrappedRef = useRef(false);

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
