import { baseApi } from '../../services/api/baseApi';

export const auctionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAuctionState: builder.query({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/state`,
        method: 'GET',
      }),
      providesTags: (_result, _err, roomIdentifier) => [
        { type: 'Room', id: `auction-${roomIdentifier}` },
      ],
    }),
    placeAuctionBid: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/bid`,
        method: 'POST',
      }),
    }),
    withdrawFromLot: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/withdraw`,
        method: 'POST',
      }),
    }),
    toggleSkipVote: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/skip-vote`,
        method: 'POST',
      }),
    }),
    getMyAuctionSquad: builder.query({
      query: ({ roomIdentifier, search, role, sort, dir }) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/squad`,
        method: 'GET',
        params: { search, role, sort, dir },
      }),
    }),
    pauseAuction: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/pause`,
        method: 'POST',
      }),
    }),
    resumeAuction: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/resume`,
        method: 'POST',
      }),
    }),
    skipAuctionCategory: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/skip-category`,
        method: 'POST',
      }),
    }),
    removeLiveParticipant: builder.mutation({
      query: ({ roomIdentifier, participantUserId }) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/participants/${encodeURIComponent(participantUserId)}`,
        method: 'DELETE',
      }),
    }),
    initiateCloseVote: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/close-vote`,
        method: 'POST',
      }),
    }),
    castCloseVote: builder.mutation({
      query: ({ roomIdentifier, approve }) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/close-vote/respond`,
        method: 'POST',
        body: { approve },
      }),
    }),
    initiateHostTransferVote: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/host-transfer-vote`,
        method: 'POST',
      }),
    }),
    castHostTransferVote: builder.mutation({
      query: ({ roomIdentifier, approve }) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/host-transfer-vote/respond`,
        method: 'POST',
        body: { approve },
      }),
    }),
    confirmHostHere: builder.mutation({
      query: (roomIdentifier) => ({
        url: `/auction/${encodeURIComponent(roomIdentifier)}/host-transfer-vote/im-here`,
        method: 'POST',
      }),
    }),
  }),
});

export const {
  useGetAuctionStateQuery,
  usePlaceAuctionBidMutation,
  useWithdrawFromLotMutation,
  useToggleSkipVoteMutation,
  useGetMyAuctionSquadQuery,
  usePauseAuctionMutation,
  useResumeAuctionMutation,
  useSkipAuctionCategoryMutation,
  useRemoveLiveParticipantMutation,
  useInitiateCloseVoteMutation,
  useCastCloseVoteMutation,
  useInitiateHostTransferVoteMutation,
  useCastHostTransferVoteMutation,
  useConfirmHostHereMutation,
} = auctionApi;
