import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useRefreshSessionMutation } from '../../features/auth/authApi';
import { clearCredentials, setCredentials } from '../../features/auth/authSlice';

function SessionBootstrap({ children }) {
  const dispatch = useDispatch();
  const [refreshSession] = useRefreshSessionMutation();
  const hasBootstrappedRef = useRef(false);

  useEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;

    refreshSession()
      .unwrap()
      .then((res) => {
        if (res?.data?.accessToken && res?.data?.user) {
          dispatch(
            setCredentials({
              accessToken: res.data.accessToken,
              user: res.data.user,
            })
          );
        } else {
          dispatch(clearCredentials());
        }
      })
      .catch(() => {
        dispatch(clearCredentials());
      });
  }, [dispatch, refreshSession]);

  return children;
}

export default SessionBootstrap;
