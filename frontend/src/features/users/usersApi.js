import { baseApi } from '../../services/api/baseApi';
import { setCredentials } from '../auth/authSlice';

export const usersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyProfile: builder.query({
      query: () => ({
        url: '/users/me',
        method: 'GET',
      }),
      providesTags: ['User'],
    }),
    changePassword: builder.mutation({
      query: (payload) => ({
        url: '/users/change-password',
        method: 'POST',
        body: payload,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const payload = data?.data;
          if (payload?.accessToken && payload?.user) {
            dispatch(
              setCredentials({
                accessToken: payload.accessToken,
                user: payload.user,
              })
            );
          }
        } catch {
          // Error is surfaced by the caller in the form UI.
        }
      },
      invalidatesTags: ['User'],
    }),
  }),
});

export const { useGetMyProfileQuery, useChangePasswordMutation } = usersApi;
