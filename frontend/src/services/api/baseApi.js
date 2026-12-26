import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { clearCredentials, setCredentials } from '../../features/auth/authSlice';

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

async function baseQueryWithReauth(args, api, extraOptions) {
  let result = await rawBaseQuery(args, api, extraOptions);
  const requestUrl = typeof args === 'string' ? args : args?.url || '';

  if (result.error?.status === 401 && !AUTH_SKIP_REFRESH_PATHS.has(requestUrl)) {
    if (!refreshPromise) {
      refreshPromise = Promise.resolve(
        rawBaseQuery({ url: '/auth/refresh', method: 'POST' }, api, extraOptions)
      ).finally(() => {
        refreshPromise = null;
      });
    }

    const refreshResult = await refreshPromise;
    const payload = refreshResult?.data?.data;

    if (payload?.accessToken && payload?.user) {
      api.dispatch(
        setCredentials({
          accessToken: payload.accessToken,
          user: payload.user,
        })
      );
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      api.dispatch(clearCredentials());
    }
  }

  return result;
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['User', 'Room', 'Franchise', 'Player', 'Auction', 'Squad', 'Evaluation'],
  endpoints: () => ({}),
});
