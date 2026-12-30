import { baseApi } from '../../services/api/baseApi';

export const squadApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSquadState: builder.query({
      query: (roomIdentifier) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}`,
        method: 'GET',
      }),
      providesTags: (_result, _err, roomIdentifier) => [
        { type: 'Squad', id: roomIdentifier },
      ],
    }),
    getAiEvaluation: builder.query({
      query: (roomIdentifier) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}/evaluation`,
        method: 'GET',
      }),
      providesTags: (_result, _err, roomIdentifier) => [
        { type: 'Squad', id: roomIdentifier },
      ],
    }),
    savePlayingXiDraft: builder.mutation({
      query: ({ roomIdentifier, ...body }) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}/draft`,
        method: 'PUT',
        body,
      }),
    }),
    lockPlayingXi: builder.mutation({
      query: ({ roomIdentifier, ...body }) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}/playing-xi`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _err, { roomIdentifier }) => [
        { type: 'Squad', id: roomIdentifier },
      ],
    }),
    beginAiEvaluation: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}/begin-evaluation`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _err, roomIdentifier) => [
        { type: 'Squad', id: roomIdentifier },
      ],
    }),
    leavePostAuctionRoom: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/squad/${encodeURIComponent(roomIdentifier)}/leave`,
        method: 'POST',
      }),
      invalidatesTags: ['Room', 'Squad'],
    }),
  }),
});

export const {
  useGetSquadStateQuery,
  useGetAiEvaluationQuery,
  useSavePlayingXiDraftMutation,
  useLockPlayingXiMutation,
  useBeginAiEvaluationMutation,
  useLeavePostAuctionRoomMutation,
} = squadApi;
