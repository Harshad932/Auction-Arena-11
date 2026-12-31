import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { clearCredentials, setCredentials } from '../../features/auth/authSlice';
import { disconnectSocket } from '../socket/socketClient';

const baseUrl = import.meta.env.DEV
  ? '/api/v1'
  : import.meta.env.VITE_API_BASE_URL || '/api/v1';

const AUTH_SKIP_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
]);

const rawBaseQuery = fetchBaseQuery({
  baseUrl,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = getState()?.auth?.accessToken;
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

let refreshPromise = null;

async function executeRefreshRequest(dispatch) {
  const response = await fetch(`${baseUrl}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) return null;
  const json = await response.json().catch(() => null);
  const payload = json?.data;
  if (payload?.accessToken && payload?.user) {
    dispatch(
      setCredentials({
        accessToken: payload.accessToken,
        user: payload.user,
      })
    );
    return payload;
  }
  return null;
}

/**
 * Shared single-flight refresh mutex across BOTH concurrent requests in one tab
 * AND simultaneous reloads across multiple tabs (via Web Locks API when supported).
 */
export function runSingleRefresh(dispatch) {
  if (!refreshPromise) {
    const run = async () => {
      if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        return navigator.locks.request('aa11-auth-refresh', () =>
          executeRefreshRequest(dispatch)
        );
      }
      return executeRefreshRequest(dispatch);
    };
    refreshPromise = run()
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function baseQueryWithReauth(args, api, extraOptions) {
  let result = await rawBaseQuery(args, api, extraOptions);
  const requestUrl = typeof args === 'string' ? args : args?.url || '';

  if (result.error?.status === 401 && !AUTH_SKIP_REFRESH_PATHS.has(requestUrl)) {
    const payload = await runSingleRefresh(api.dispatch);

    if (payload?.accessToken && payload?.user) {
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      disconnectSocket();
      api.dispatch(clearCredentials());
      api.dispatch(baseApi.util.resetApiState());
    }
  }

  return result;
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'User',
    'Room',
    'Franchise',
    'Player',
    'Auction',
    'Squad',
    'Evaluation',
    'AdminOverview',
    'AdminUsers',
    'AdminPlayers',
    'AdminRooms',
    'AdminAi',
    'AdminHealth',
  ],
  endpoints: () => ({}),
});
