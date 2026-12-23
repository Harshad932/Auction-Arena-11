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
    closeRoom: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/rooms/${encodeURIComponent(roomIdentifier)}/close`,
        method: 'POST',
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
  }),
});

export const {
  useCreateRoomMutation,
  useGetCurrentRoomQuery,
  useGetRoomByIdQuery,
  useAcceptJoinRequestMutation,
  useRejectJoinRequestMutation,
  useRemoveParticipantMutation,
  useCloseRoomMutation,
  useStartAuctionMutation,
} = roomsApi;
