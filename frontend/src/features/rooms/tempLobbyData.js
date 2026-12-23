import { ROOM_ROLES } from './roomConstants';

/**
 * TEMPORARY STATIC PREVIEW DATA — NOT PERSISTED.
 *
 * Backend room, membership, join-request, and franchise endpoints are not yet
 * implemented (backend/src/modules/rooms and franchises are empty).
 * Remove this file and replace with RTK Query + Socket.IO room data once the
 * backend APIs are available.
 */
export const IS_TEMPORARY_STATIC_DATA = true;

// Per current scope, static preview renders the Host view only.
export const STATIC_PREVIEW_ROLE = ROOM_ROLES.HOST;

export function buildTemporaryLobbyRoom({ roomCode, currentUser }) {
  const normalizedCode = (roomCode || 'AX-718').toUpperCase().replace(/^#/, '');
  const hostUsername = currentUser?.username || 'harshad';
  const hostFullName = currentUser?.fullName || 'Harshad Sharma';
  const hostUserId = currentUser?.id || 'preview-host-user';
  const inviteOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://auctionarena11.app';

  return {
    id: `preview-room-${normalizedCode}`,
    roomCode: normalizedCode,
    roomName: 'Champions Night Auction',
    status: 'WAITING_FOR_PLAYERS',
    hostUserId,
    hostUsername,
    maxParticipants: 10,
    minParticipants: 2,
    inviteLink: `${inviteOrigin}/join/${normalizedCode}`,
    isTemporaryData: true,
    participants: [
      {
        userId: hostUserId,
        username: hostUsername,
        fullName: hostFullName,
        isHost: true,
        joinOrder: 1,
        membershipStatus: 'ACTIVE',
        connectionStatus: 'ONLINE',
        isReady: true,
        franchise: {
          teamName: 'Mumbai Blasters',
          abbreviation: 'MB',
          teamColour: '#1E90FF',
          colourName: 'Electric Blue',
        },
      },
      {
        userId: 'preview-user-2',
        username: 'arjun_v',
        fullName: 'Arjun Verma',
        isHost: false,
        joinOrder: 2,
        membershipStatus: 'ACTIVE',
        connectionStatus: 'ONLINE',
        isReady: true,
        franchise: {
          teamName: 'Chennai Warriors',
          abbreviation: 'CW',
          teamColour: '#FACC15',
          colourName: 'Solar Gold',
        },
      },
      {
        userId: 'preview-user-3',
        username: 'vikram_s',
        fullName: 'Vikram Singh',
        isHost: false,
        joinOrder: 3,
        membershipStatus: 'ACTIVE',
        connectionStatus: 'ONLINE',
        isReady: true,
        franchise: {
          teamName: 'Delhi Strikers',
          abbreviation: 'DS',
          teamColour: '#EF4444',
          colourName: 'Crimson Red',
        },
      },
      {
        userId: 'preview-user-4',
        username: 'neha_r',
        fullName: 'Neha Rao',
        isHost: false,
        joinOrder: 4,
        membershipStatus: 'ACTIVE',
        connectionStatus: 'ONLINE',
        isReady: false,
        franchise: null,
      },
    ],
    pendingJoinRequests: [
      {
        id: 'preview-req-1',
        userId: 'preview-req-user-1',
        username: 'rohan_k',
        fullName: 'Rohan Kulkarni',
        via: 'Invite Code',
        requestedLabel: 'Just now',
      },
      {
        id: 'preview-req-2',
        userId: 'preview-req-user-2',
        username: 'kabir_m',
        fullName: 'Kabir Malhotra',
        via: 'Invite Link',
        requestedLabel: '42s ago',
      },
    ],
  };
}
