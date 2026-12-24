import { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken } from '../features/auth/authSlice';
import LiveAuctionArena from '../features/auction/LiveAuctionArena';
import {
  useDeleteRoomMutation,
  useGetRoomByIdQuery,
} from '../features/rooms/roomsApi';
import { connectSocketWithToken } from '../services/socket/socketClient';

function AuctionStartedPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);

  const {
    data: roomResponse,
    isLoading,
    error,
  } = useGetRoomByIdQuery(roomCode, {
    skip: !roomCode,
  });

  const room = roomResponse?.data?.room || null;
  const isHost = room?.role === 'HOST';

  const hostHandle = useMemo(() => {
    const hostMember = room?.participants?.find((p) => p.isHost);
    return hostMember?.username || 'harshad';
  }, [room?.participants]);

  const [deleteRoom, { isLoading: isDeleting }] = useDeleteRoomMutation();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = isHost
      ? 'Auction Arena XI • Host'
      : 'Auction Arena XI • Live Auction';
    return () => {
      document.title = previousTitle;
    };
  }, [isHost]);

  useEffect(() => {
    if (!accessToken || !room?.roomCode) return undefined;
    const sock = connectSocketWithToken(accessToken);
    if (!sock) return undefined;

    const joinChannel = () => {
      sock.emit('room:join', room.roomCode);
    };
    const handleClosed = () => {
      navigate('/dashboard', { replace: true });
    };

    if (sock.connected) {
      joinChannel();
    }
    sock.on('connect', joinChannel);
    sock.on('room:closed', handleClosed);

    return () => {
      sock.off('connect', joinChannel);
      sock.off('room:closed', handleClosed);
      sock.emit('room:leave', room.id);
    };
  }, [accessToken, navigate, room?.id, room?.roomCode]);

  const handleCloseRoom = async () => {
    if (!isHost || !room?.roomCode) return;
    await deleteRoom(room.roomCode).unwrap();
    navigate('/dashboard', { replace: true });
  };

  if (isLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050912] text-[#F8FAFC] p-6">
        <p className="font-mono text-[13px] uppercase tracking-wider text-[#6fe6f5]">
          Entering live arena...
        </p>
      </main>
    );
  }

  if (error || !room) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-[#050912] text-[#F8FAFC] p-6 gap-5 text-center">
        <h1 className="font-headline text-[28px] uppercase tracking-wide">
          Arena Unavailable
        </h1>
        <p className="font-body text-[15px] text-[#CBD5E1] max-w-md">
          {error?.data?.message ||
            'This auction room could not be loaded or may have been closed.'}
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

  return (
    <LiveAuctionArena
      isHost={isHost}
      roomLabel={room.roomCode || roomCode}
      hostHandle={hostHandle}
      onCloseRoom={isHost ? handleCloseRoom : undefined}
      isClosingRoom={isDeleting}
      onExitArena={() => navigate('/dashboard', { replace: true })}
    />
  );
}

export default AuctionStartedPage;
