import { baseApi } from '../../services/api/baseApi';

export const roomsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    createRoom: builder.mutation({
      query: (payload) => ({
        url: '/rooms',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Room'],
    }),
    getCurrentRoom: builder.query({
      query: () => ({
        url: '/rooms/current',
        method: 'GET',
      }),
      providesTags: ['Room'],
    }),
    getRoomById: builder.query({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}`,
        method: 'GET',
      }),
      providesTags: (_result, _err, roomIdentifier) => [
        'Room',
        { type: 'Room', id: roomIdentifier },
      ],
    }),
    createJoinRequest: builder.mutation({
      query: (payload) => ({
        url: '/rooms/join-requests',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Room'],
    }),
    getMyPendingJoinRequest: builder.query({
      query: () => ({
        url: '/rooms/join-requests/mine',
        method: 'GET',
      }),
      providesTags: ['Room'],
    }),
    cancelJoinRequest: builder.mutation({
      query: (requestId) => ({
        url: `/rooms/join-requests/${encodeURIComponent(requestId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Room'],
    }),
    acceptJoinRequest: builder.mutation({
      query: ({ roomIdentifier, requestId }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/join-requests/${encodeURIComponent(requestId)}/accept`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Room'],
    }),
    rejectJoinRequest: builder.mutation({
      query: ({ roomIdentifier, requestId }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/join-requests/${encodeURIComponent(requestId)}/reject`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Room'],
    }),
    removeParticipant: builder.mutation({
      query: ({ roomIdentifier, participantUserId }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/participants/${encodeURIComponent(participantUserId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Room'],
    }),
    leaveRoom: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/leave`,
        method: 'POST',
      }),
      invalidatesTags: ['Room'],
    }),
    saveParticipantFranchise: builder.mutation({
      query: ({ roomIdentifier, ...body }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/franchise`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['Room'],
    }),
    setParticipantReady: builder.mutation({
      query: ({ roomIdentifier, ready }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/ready`,
        method: 'PATCH',
        body: { ready },
      }),
      invalidatesTags: ['Room'],
    }),
    closeRoom: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/close`,
        method: 'POST',
      }),
      invalidatesTags: ['Room'],
    }),
    deleteRoom: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Room'],
    }),
    startAuction: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/start`,
        method: 'POST',
      }),
      invalidatesTags: ['Room'],
    }),
    transferHost: builder.mutation({
      query: ({ roomIdentifier, targetUserId }) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/transfer-host`,
        method: 'POST',
        body: { targetUserId },
      }),
      invalidatesTags: ['Room', 'Squad'],
    }),
  }),
});

export const {
  useCreateRoomMutation,
  useGetCurrentRoomQuery,
  useGetRoomByIdQuery,
  useCreateJoinRequestMutation,
  useGetMyPendingJoinRequestQuery,
  useCancelJoinRequestMutation,
  useAcceptJoinRequestMutation,
  useRejectJoinRequestMutation,
  useRemoveParticipantMutation,
  useLeaveRoomMutation,
  useSaveParticipantFranchiseMutation,
  useSetParticipantReadyMutation,
  useCloseRoomMutation,
  useDeleteRoomMutation,
  useStartAuctionMutation,
  useTransferHostMutation,
} = roomsApi;
