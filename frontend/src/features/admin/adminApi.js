import { baseApi } from '../../services/api/baseApi';

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      search.set(k, String(v));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminOverview: builder.query({
      query: (days = 30) => `/admin/analytics/overview?days=${days}`,
      transformResponse: (res) => res.data,
      providesTags: ['AdminOverview'],
    }),
    getAdminUsers: builder.query({
      query: (params = {}) => `/admin/users${buildQuery(params)}`,
      transformResponse: (res) => res.data,
      providesTags: ['AdminUsers'],
    }),
    updateAdminUserStatus: builder.mutation({
      query: ({ userId, accountStatus }) => ({
        url: `/admin/users/${userId}/status`,
        method: 'PATCH',
        body: { accountStatus },
      }),
      invalidatesTags: ['AdminUsers', 'AdminOverview'],
    }),
    getAdminPlayers: builder.query({
      query: (params = {}) => `/admin/players${buildQuery(params)}`,
      transformResponse: (res) => res.data,
      providesTags: ['AdminPlayers'],
    }),
    createAdminPlayer: builder.mutation({
      query: (body) => ({
        url: '/admin/players',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['AdminPlayers', 'AdminOverview'],
    }),
    updateAdminPlayer: builder.mutation({
      query: ({ playerId, body }) => ({
        url: `/admin/players/${playerId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['AdminPlayers', 'AdminOverview'],
    }),
    toggleAdminPlayerActive: builder.mutation({
      query: ({ playerId, isActive }) => ({
        url: `/admin/players/${playerId}/active`,
        method: 'PATCH',
        body: { isActive },
      }),
      invalidatesTags: ['AdminPlayers', 'AdminOverview'],
    }),
    uploadAdminPlayerPhoto: builder.mutation({
      query: (body) => ({
        url: '/admin/players/photo',
        method: 'POST',
        body,
      }),
    }),
    importAdminPlayers: builder.mutation({
      query: (body) => ({
        url: '/admin/players/import',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['AdminPlayers', 'AdminOverview'],
    }),
    getAdminRooms: builder.query({
      query: () => '/admin/rooms',
      transformResponse: (res) => res.data,
      providesTags: ['AdminRooms'],
    }),
    forceCloseAdminRoom: builder.mutation({
      query: (roomId) => ({
        url: `/admin/rooms/${roomId}/force-close`,
        method: 'POST',
      }),
      invalidatesTags: ['AdminRooms', 'AdminOverview'],
    }),
    kickAdminParticipant: builder.mutation({
      query: ({ roomId, userId }) => ({
        url: `/admin/rooms/${roomId}/participants/${userId}/kick`,
        method: 'POST',
      }),
      invalidatesTags: ['AdminRooms', 'AdminOverview'],
    }),
    recoverAdminRoomTimer: builder.mutation({
      query: (roomId) => ({
        url: `/admin/rooms/${roomId}/recover`,
        method: 'POST',
      }),
      invalidatesTags: ['AdminRooms'],
    }),
    getAdminAiMetrics: builder.query({
      query: () => '/admin/ai/metrics',
      transformResponse: (res) => res.data,
      providesTags: ['AdminAi'],
    }),
    getAdminSystemHealth: builder.query({
      query: () => '/admin/system/health',
      transformResponse: (res) => res.data,
      providesTags: ['AdminHealth'],
    }),
  }),
});

export const {
  useGetAdminOverviewQuery,
  useGetAdminUsersQuery,
  useUpdateAdminUserStatusMutation,
  useGetAdminPlayersQuery,
  useCreateAdminPlayerMutation,
  useUpdateAdminPlayerMutation,
  useToggleAdminPlayerActiveMutation,
  useUploadAdminPlayerPhotoMutation,
  useImportAdminPlayersMutation,
  useGetAdminRoomsQuery,
  useForceCloseAdminRoomMutation,
  useKickAdminParticipantMutation,
  useRecoverAdminRoomTimerMutation,
  useGetAdminAiMetricsQuery,
  useGetAdminSystemHealthQuery,
} = adminApi;
