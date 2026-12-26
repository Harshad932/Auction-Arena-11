import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useCastCloseVoteMutation,
  useCastHostTransferVoteMutation,
  useConfirmHostHereMutation,
  useGetAuctionStateQuery,
  useInitiateCloseVoteMutation,
  useInitiateHostTransferVoteMutation,
  usePauseAuctionMutation,
  usePlaceAuctionBidMutation,
  useRemoveLiveParticipantMutation,
  useResumeAuctionMutation,
  useSkipAuctionCategoryMutation,
  useToggleSkipVoteMutation,
  useWithdrawFromLotMutation,
} from '../features/auction/auctionApi';
import LiveAuctionArena from '../features/auction/LiveAuctionArena';
import { useLeavePostAuctionRoomMutation } from '../features/squad/squadApi';
import {
  useDeleteRoomMutation,
  useLeaveRoomMutation,
  useTransferHostMutation,
} from '../features/rooms/roomsApi';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';

function AuctionStartedPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const {
    data: auctionResponse,
    isLoading,
    error,
    refetch,
  } = useGetAuctionStateQuery(roomCode, {
    skip: !roomCode,
    pollingInterval: 3000,
  });

  const [placeBid] = usePlaceAuctionBidMutation();
  const [withdrawFromLot] = useWithdrawFromLotMutation();
  const [toggleSkipVote] = useToggleSkipVoteMutation();
  const [pauseAuction] = usePauseAuctionMutation();
  const [resumeAuction] = useResumeAuctionMutation();
  const [skipAuctionCategory] = useSkipAuctionCategoryMutation();
  const [removeLiveParticipant] = useRemoveLiveParticipantMutation();
  const [initiateCloseVote] = useInitiateCloseVoteMutation();
  const [castCloseVote] = useCastCloseVoteMutation();
  const [initiateHostTransferVote] = useInitiateHostTransferVoteMutation();
  const [castHostTransferVote] = useCastHostTransferVoteMutation();
  const [confirmHostHere] = useConfirmHostHereMutation();
  const [transferHost] = useTransferHostMutation();
  const [deleteRoom] = useDeleteRoomMutation();
  const [leaveRoom] = useLeaveRoomMutation();
  const [leavePostAuction] = useLeavePostAuctionRoomMutation();

  const [busyAction, setBusyAction] = useState(null);
  const [liveState, setLiveState] = useState(null);
  const [soloClosedMessage, setSoloClosedMessage] = useState(null);
  const [noticeMessage, setNoticeMessage] = useState('');
  const [newHostModal, setNewHostModal] = useState(null);

  // Keep latest authoritative state synced from query response & auto-redirect after auction ends
  useEffect(() => {
    const state = auctionResponse?.data;
    if (!state) return;
    setLiveState(state);
    const targetCode = state.room?.roomCode || roomCode;
    if (state.room?.status === 'EVALUATING') {
      navigate(`/rooms/${targetCode}/evaluating`, { replace: true });
    } else if (state.room?.status === 'COMPLETED' || state.session?.phase === 'COMPLETED') {
      const hasMin = (state.myFranchise?.squadCount ?? 0) >= 15;
      navigate(
        hasMin ? `/rooms/${targetCode}/playing-xi` : `/rooms/${targetCode}/finalized`,
        { replace: true }
      );
    }
  }, [auctionResponse?.data, navigate, roomCode]);

  const auctionState = liveState || auctionResponse?.data || null;
  const isHost = Boolean(auctionState?.room?.isHost);
  const roomId = auctionState?.room?.id;
  const activeRoomCode = auctionState?.room?.roomCode || roomCode;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = isHost
      ? 'Auction Arena XI • Host'
      : 'Auction Arena XI • Live Auction';
    return () => {
      document.title = previousTitle;
    };
  }, [isHost]);

  // Real-time Socket.IO room updates
  useEffect(() => {
    if (!accessToken || !activeRoomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const joinChannel = () => {
      sock.emit('room:join', activeRoomCode);
    };
    const handleAuctionUpdated = () => {
      refetch();
    };
    const handleSoloClosed = (payload) => {
      setSoloClosedMessage(
        payload?.message || 'All other players left the auction. This room is now closed.'
      );
    };
    const handleHostTransferred = (payload) => {
      if (currentUser?.id && payload?.newHostUserId === currentUser.id) {
        setNewHostModal({
          reason: payload.reason || 'HOST_LEFT',
        });
      } else if (payload?.newHostUsername) {
        setNoticeMessage(`@${payload.newHostUsername} is now the room host.`);
        window.setTimeout(() => setNoticeMessage(''), 4000);
      }
      refetch();
    };
    const handleCloseVoteResult = (payload) => {
      if (!payload?.approved) {
        setNoticeMessage('Close-room vote did not reach majority — auction continues.');
        window.setTimeout(() => setNoticeMessage(''), 4000);
      }
      refetch();
    };
    const handleHostVoteResult = (payload) => {
      if (!payload?.approved) {
        setNoticeMessage(
          payload?.reason === 'HOST_HERE'
            ? 'Host confirmed they are here — transfer vote cancelled.'
            : 'Host transfer vote did not reach majority — current host stays.'
        );
        window.setTimeout(() => setNoticeMessage(''), 4000);
      }
      refetch();
    };
    const handleClosed = () => {
      navigate('/dashboard', { replace: true });
    };
    const handleRemoved = () => {
      navigate('/dashboard', { replace: true });
    };

    if (sock.connected) {
      joinChannel();
    }
    sock.on('connect', joinChannel);
    sock.on('auction:updated', handleAuctionUpdated);
    sock.on('auction:bidPlaced', handleAuctionUpdated);
    sock.on('auction:phaseChanged', handleAuctionUpdated);
    sock.on('auction:closeVoteUpdated', handleAuctionUpdated);
    sock.on('auction:closeVoteResult', handleCloseVoteResult);
    sock.on('auction:hostTransferVoteUpdated', handleAuctionUpdated);
    sock.on('auction:hostTransferVoteResult', handleHostVoteResult);
    sock.on('room:hostTransferred', handleHostTransferred);
    sock.on('room:soloClosed', handleSoloClosed);
    sock.on('room:closed', handleClosed);
    sock.on('room:participantRemoved', handleRemoved);

    return () => {
      sock.off('connect', joinChannel);
      sock.off('auction:updated', handleAuctionUpdated);
      sock.off('auction:bidPlaced', handleAuctionUpdated);
      sock.off('auction:phaseChanged', handleAuctionUpdated);
      sock.off('auction:closeVoteUpdated', handleAuctionUpdated);
      sock.off('auction:closeVoteResult', handleCloseVoteResult);
      sock.off('auction:hostTransferVoteUpdated', handleAuctionUpdated);
      sock.off('auction:hostTransferVoteResult', handleHostVoteResult);
      sock.off('room:hostTransferred', handleHostTransferred);
      sock.off('room:soloClosed', handleSoloClosed);
      sock.off('room:closed', handleClosed);
      sock.off('room:participantRemoved', handleRemoved);
      if (roomId) sock.emit('room:leave', roomId);
    };
  }, [accessToken, activeRoomCode, currentUser?.id, navigate, refetch, roomId]);

  const runAction = async (name, fn) => {
    setBusyAction(name);
    try {
      const res = await fn();
      if (res?.data?.soloClosed) {
        setSoloClosedMessage('All other players left the auction. This room is now closed.');
        return res;
      }
      if (res?.data?.closed) {
        navigate('/dashboard', { replace: true });
        return res;
      }
      if (res?.data?.session) {
        setLiveState(res.data);
      }
      return res;
    } finally {
      setBusyAction(null);
    }
  };

  if (isLoading && !auctionState) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050912] text-[#F8FAFC] p-6">
        <p className="font-mono text-[13px] uppercase tracking-wider text-[#6fe6f5]">
          Entering live arena...
        </p>
      </main>
    );
  }

  if ((error || !auctionState) && !liveState) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#050912] text-[#F8FAFC] p-6 gap-5 text-center">
        <h1 className="font-headline text-[28px] uppercase tracking-wide">
          Arena Unavailable
        </h1>
        <p className="font-body text-[15px] text-[#CBD5E1] max-w-md">
          {error?.data?.message ||
            'This live auction could not be loaded or may have been closed.'}
        </p>
        <Link
          to="/dashboard"
          className="chamfer-sm inline-flex items-center gap-2 px-5 py-2.5 bg-[#00D4FF]/15 border border-[#00D4FF]/50 text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050912] transition-colors font-mono text-[12px] uppercase"
        >
          Back to Dashboard
        </Link>
      </main>
    );
  }

  if (soloClosedMessage) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050912] text-[#F8FAFC] p-6">
        <div
          role="alertdialog"
          aria-modal="true"
          className="max-w-md w-full rounded-xl bg-[#0d1524] border border-amber-400/60 p-7 text-center space-y-4 shadow-2xl"
        >
          <span className="material-symbols-outlined text-[42px] text-amber-300" aria-hidden="true">
            groups
          </span>
          <h1 className="font-headline text-[24px] uppercase tracking-wide text-white">
            Room Closed
          </h1>
          <p className="text-[14px] text-slate-300 leading-relaxed">{soloClosedMessage}</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard', { replace: true })}
            className="w-full py-2.5 rounded-lg bg-amber-400 text-[#1c1300] font-bold text-[13px] uppercase tracking-wider cursor-pointer hover:brightness-110"
          >
            Back to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <>
    <LiveAuctionArena
      auctionState={auctionState}
      busyAction={busyAction}
      noticeMessage={noticeMessage}
      onPlaceBid={() => runAction('bid', () => placeBid(activeRoomCode).unwrap())}
      onWithdraw={() => runAction('withdraw', () => withdrawFromLot(activeRoomCode).unwrap())}
      onToggleSkipVote={() => runAction('skipVote', () => toggleSkipVote(activeRoomCode).unwrap())}
      onPause={() => runAction('pause', () => pauseAuction(activeRoomCode).unwrap())}
      onResume={() => runAction('resume', () => resumeAuction(activeRoomCode).unwrap())}
      onSkipCategory={() => runAction('skipCategory', () => skipAuctionCategory(activeRoomCode).unwrap())}
      onInitiateCloseVote={() => runAction('closeVote', () => initiateCloseVote(activeRoomCode).unwrap())}
      onCastCloseVote={(approve) =>
        runAction('closeVoteCast', () =>
          castCloseVote({ roomIdentifier: activeRoomCode, approve }).unwrap()
        )
      }
      onTransferHost={(targetUserId) =>
        runAction('transferHost', async () => {
          const res = await transferHost({ roomIdentifier: activeRoomCode, targetUserId }).unwrap();
          await refetch();
          return res;
        })
      }
      onInitiateHostTransferVote={() =>
        runAction('hostVoteStart', () => initiateHostTransferVote(activeRoomCode).unwrap())
      }
      onCastHostTransferVote={(approve) =>
        runAction('hostVoteCast', () =>
          castHostTransferVote({ roomIdentifier: activeRoomCode, approve }).unwrap()
        )
      }
      onConfirmHostHere={() =>
        runAction('hostImHere', () => confirmHostHere(activeRoomCode).unwrap())
      }
      onRemoveParticipant={(participantUserId) =>
        runAction('remove', () =>
          removeLiveParticipant({ roomIdentifier: activeRoomCode, participantUserId }).unwrap()
        )
      }
      onCloseRoom={async () => {
        setBusyAction('close');
        try {
          await deleteRoom(activeRoomCode).unwrap();
          navigate('/dashboard', { replace: true });
        } finally {
          setBusyAction(null);
        }
      }}
      onLeaveRoom={async () => {
        setBusyAction('leave');
        try {
          await leaveRoom(activeRoomCode).unwrap();
          navigate('/dashboard', { replace: true });
        } finally {
          setBusyAction(null);
        }
      }}
      onExitArena={async () => {
        if (auctionState?.room?.status === 'COMPLETED' || auctionState?.room?.status === 'EVALUATING') {
          try {
            await leavePostAuction(activeRoomCode).unwrap();
          } catch {
            // Proceed to dashboard cleanly
          }
        }
        navigate('/dashboard', { replace: true });
      }}
      onProceedToXi={() => navigate(`/rooms/${activeRoomCode}/playing-xi`, { replace: true })}
    />
    <NewHostDialog
      open={Boolean(newHostModal)}
      roomName={auctionState?.room?.roomName}
      roomCode={activeRoomCode}
      reason={newHostModal?.reason}
      onClose={() => setNewHostModal(null)}
    />
    </>
  );
}

export default AuctionStartedPage;
