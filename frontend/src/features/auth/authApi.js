import { baseApi } from '../../services/api/baseApi';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    requestRegisterOtp: builder.mutation({
      query: (payload) => ({
        url: '/auth/register/request-otp',
        method: 'POST',
        body: payload,
      }),
    }),
    verifyRegisterOtp: builder.mutation({
      query: (payload) => ({
        url: '/auth/register/verify-otp',
        method: 'POST',
        body: payload,
      }),
    }),
    registerUser: builder.mutation({
      query: (payload) => ({
        url: '/auth/register',
        method: 'POST',
        body: payload,
      }),
    }),
    loginUser: builder.mutation({
      query: (payload) => ({
        url: '/auth/login',
        method: 'POST',
        body: payload,
      }),
    }),
    refreshSession: builder.mutation({
      query: () => ({
        url: '/auth/refresh',
        method: 'POST',
      }),
    }),
    logoutUser: builder.mutation({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
    }),
    requestForgotPasswordOtp: builder.mutation({
      query: (payload) => ({
        url: '/auth/forgot-password/request-otp',
        method: 'POST',
        body: payload,
      }),
    }),
    resetPasswordWithOtp: builder.mutation({
      query: (payload) => ({
        url: '/auth/forgot-password/reset',
        method: 'POST',
        body: payload,
      }),
    }),
    forgotPassword: builder.mutation({
      query: (payload) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        body: payload,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useRequestRegisterOtpMutation,
  useVerifyRegisterOtpMutation,
  useRegisterUserMutation,
  useLoginUserMutation,
  useRefreshSessionMutation,
  useLogoutUserMutation,
  useRequestForgotPasswordOtpMutation,
  useResetPasswordWithOtpMutation,
  useForgotPasswordMutation,
} = authApi;
