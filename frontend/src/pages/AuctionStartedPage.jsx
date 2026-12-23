import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { selectAccessToken } from '../features/auth/authSlice';
import {
  useDeleteRoomMutation,
  useGetRoomByIdQuery,
} from '../features/rooms/roomsApi';
import { connectSocketWithToken } from '../services/socket/socketClient';

function AuctionStartedPage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const accessToken = useSelector(selectAccessToken);

  const { data: roomResponse } = useGetRoomByIdQuery(roomCode, {
    skip: !roomCode,
  });
  const room = roomResponse?.data?.room || null;
  const isHost = room?.role === 'HOST';

  const [deleteRoom, { isLoading: isDeleting }] = useDeleteRoomMutation();
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Auction Started';
    return () => {
      document.title = previousTitle;
    };
  }, []);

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

  useEffect(() => {
    if (!showConfirm) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) {
        setShowConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, showConfirm]);

  const handleConfirmDelete = async () => {
    if (!room?.roomCode || isDeleting) return;
    setErrorMsg('');
    try {
      await deleteRoom(room.roomCode).unwrap();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMsg(err?.data?.message || 'Unable to delete auction right now.');
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#050912] text-[#F8FAFC] p-6 gap-6">
      <h1 className="font-headline text-headline-lg tracking-wide uppercase">
        Auction Started
      </h1>

      {isHost && (
        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setShowConfirm(true);
          }}
          className="chamfer-sm inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/60 text-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white transition-colors font-mono text-[13px] uppercase"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            delete_forever
          </span>
          Delete Auction
        </button>
      )}

      {showConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-auction-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeleting) setShowConfirm(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm chamfer-lg bg-[#08101E] border border-[#FF3B5C]/60 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#FF3B5C]" aria-hidden="true">
                delete_forever
              </span>
              <h2 id="delete-auction-title" className="font-headline text-[20px] text-[#F8FAFC] uppercase">
                Delete Auction?
              </h2>
            </div>
            <p className="font-body text-[15px] text-[#CBD5E1]">
              Everyone will be removed and this auction room will be permanently deleted.
            </p>
            {errorMsg && (
              <p className="font-body text-[13px] text-[#FF6B81]">{errorMsg}</p>
            )}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowConfirm(false)}
                className="chamfer-sm px-4 py-2 bg-[#141E33] border border-[#38BDF8]/30 text-[#F8FAFC] font-mono text-[12px] uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="chamfer-sm px-4 py-2 bg-[#FF3B5C] text-white font-mono text-[12px] uppercase hover:brightness-110 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete Auction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default AuctionStartedPage;
