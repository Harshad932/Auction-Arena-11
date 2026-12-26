import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken, selectCurrentUser } from '../features/auth/authSlice';
import {
  useGetSquadStateQuery,
  useLeavePostAuctionRoomMutation,
} from '../features/squad/squadApi';
import { useDeleteRoomMutation } from '../features/rooms/roomsApi';
import NewHostDialog from '../features/rooms/components/NewHostDialog';
import { connectSocketWithToken } from '../services/socket/socketClient';
import '../features/squad/squad.css';

export default function AiEvaluatingPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);
  const currentUser = useSelector(selectCurrentUser);

  const { data: squadRes, refetch } = useGetSquadStateQuery(roomCode, {
    skip: !roomCode,
    pollingInterval: 5000,
  });
  const [leavePostAuction, { isLoading: isLeaving }] = useLeavePostAuctionRoomMutation();
  const [deleteRoom, { isLoading: isClosing }] = useDeleteRoomMutation();
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [newHostModal, setNewHostModal] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const room = squadRes?.data?.room || null;
  const isHost = Boolean(room?.isHost);
  const activeRoomCode = room?.roomCode || roomCode;

  useEffect(() => {
    const prev = document.title;
    document.title = 'Auction Arena XI — AI Evaluating';
    return () => {
      document.title = prev;
    };
  }, []);

  useEffect(() => {
    if (!accessToken || !activeRoomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const join = () => sock.emit('room:join', activeRoomCode);
    const onClosed = () => navigate('/dashboard', { replace: true });
    const onRemoved = () => navigate('/dashboard', { replace: true });
    const onUpdated = () => refetch();
    const onHostTransferred = (payload) => {
      if (currentUser?.id && payload?.newHostUserId === currentUser.id) {
        setNewHostModal({ reason: payload.reason || 'HOST_LEFT' });
      }
      refetch();
    };

    if (sock.connected) join();
    sock.on('connect', join);
    sock.on('room:closed', onClosed);
    sock.on('room:participantRemoved', onRemoved);
    sock.on('squad:updated', onUpdated);
    sock.on('room:hostTransferred', onHostTransferred);

    return () => {
      sock.off('connect', join);
      sock.off('room:closed', onClosed);
      sock.off('room:participantRemoved', onRemoved);
      sock.off('squad:updated', onUpdated);
      sock.off('room:hostTransferred', onHostTransferred);
      if (room?.id) sock.emit('room:leave', room.id);
    };
  }, [accessToken, activeRoomCode, currentUser?.id, navigate, refetch, room?.id]);

  const handleLeave = async () => {
    if (isLeaving || isClosing) return;
    setErrorMsg('');
    try {
      await leavePostAuction(activeRoomCode).unwrap();
    } catch {
      // Proceed to dashboard gracefully
    }
    navigate('/dashboard', { replace: true });
  };

  const handleCloseRoom = async () => {
    if (!isHost || isClosing) return;
    setErrorMsg('');
    try {
      await deleteRoom(activeRoomCode).unwrap();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      // If all participants already left and auto-cleanup deleted the room, return cleanly.
      if (err?.status === 404 || err?.data?.error?.code === 'ROOM_NOT_FOUND') {
        navigate('/dashboard', { replace: true });
        return;
      }
      setShowCloseConfirm(false);
      setErrorMsg(err?.data?.message || 'Unable to close room right now.');
    }
  };

  return (
    <div className="xi-shell items-center justify-center p-6 text-center relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_60%_45%_at_50%_40%,rgba(56,189,248,0.16),transparent_70%)]" />

      <div className="relative z-10 max-w-md w-full xi-panel p-8 flex flex-col items-center gap-5 shadow-2xl">
        <div className="relative w-20 h-20 flex items-center justify-center">
          <span className="ai-pulse-ring absolute inset-0 rounded-full border-2 border-sky-400/60" />
          <span className="ai-pulse-ring-delay absolute inset-0 rounded-full border-2 border-amber-400/50" />
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI"
            className="w-14 h-14 rounded-xl object-contain bg-[#09101c] border border-[#2a3f5f] p-1 relative z-10"
          />
        </div>

        <div className="space-y-2">
          <h1 className="font-headline text-[30px] uppercase tracking-wide text-white leading-tight">
            AI Evaluating
          </h1>
          <p className="text-[14px] text-slate-300 leading-relaxed">
            Analyzing all locked Playing XIs for{' '}
            <strong className="text-sky-300">{room?.roomName || `Room #${activeRoomCode}`}</strong>.
          </p>
        </div>

        {errorMsg ? (
          <p className="text-[12.5px] text-rose-300 bg-rose-500/10 border border-rose-400/40 rounded-lg px-3 py-2 w-full">
            {errorMsg}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
          <button
            type="button"
            disabled={isLeaving || isClosing}
            onClick={handleLeave}
            className="flex-1 min-w-[140px] px-4 py-2.5 rounded-lg bg-[#152031] border border-[#2a3a52] hover:bg-[#1e2d45] text-slate-100 text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            {isLeaving ? 'Leaving...' : 'Leave Room'}
          </button>

          {isHost ? (
            <button
              type="button"
              disabled={isClosing || isLeaving}
              onClick={() => setShowCloseConfirm(true)}
              className="flex-1 min-w-[140px] px-4 py-2.5 rounded-lg bg-rose-600/20 border border-rose-500/60 hover:bg-rose-600 text-rose-200 hover:text-white text-[12px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              {isClosing ? 'Closing...' : 'Close Room'}
            </button>
          ) : null}
        </div>
      </div>

      {isHost && showCloseConfirm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#101827] border border-rose-500/50 p-5 space-y-4 shadow-2xl text-left">
            <h2 className="text-[16px] font-bold text-white uppercase">Close Room?</h2>
            <p className="text-[13px] text-slate-300">
              This will end the session for everyone and permanently delete this room’s auction data.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isClosing}
                onClick={() => setShowCloseConfirm(false)}
                className="px-3.5 py-2 rounded-lg border border-[#334155] bg-[#152031] text-slate-200 text-[12px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isClosing}
                onClick={handleCloseRoom}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-bold uppercase"
              >
                {isClosing ? 'Closing...' : 'Close Room'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <NewHostDialog
        isOpen={Boolean(newHostModal)}
        reason={newHostModal?.reason}
        onClose={() => setNewHostModal(null)}
      />
    </div>
  );
}
