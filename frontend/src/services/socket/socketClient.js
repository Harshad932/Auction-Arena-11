import { io } from 'socket.io-client';

const socketUrl = import.meta.env.DEV
  ? window.location.origin
  : import.meta.env.VITE_SOCKET_URL || window.location.origin;

export const socket = io(socketUrl, {
  autoConnect: false,
  withCredentials: true,
});

let currentSocketToken = null;
let authRefresher = null;
let isRefreshingSocketToken = false;

export function setSocketAuthRefresher(fn) {
  authRefresher = typeof fn === 'function' ? fn : null;
}

socket.on('connect_error', async (err) => {
  if (err?.message !== 'UNAUTHORIZED' || !authRefresher || isRefreshingSocketToken) return;
  isRefreshingSocketToken = true;
  try {
    const newToken = await authRefresher();
    if (newToken && newToken !== currentSocketToken) {
      currentSocketToken = newToken;
      socket.auth = { token: newToken };
      socket.connect();
    } else if (!newToken) {
      disconnectSocket();
    }
  } catch {
    disconnectSocket();
  } finally {
    isRefreshingSocketToken = false;
  }
});

export function disconnectSocket() {
  currentSocketToken = null;
  socket.auth = {};
  if (socket.connected || socket.active) {
    socket.disconnect();
  }
}

export function connectSocketWithToken(accessToken) {
  if (!accessToken) {
    disconnectSocket();
    return null;
  }

  if (socket.connected && currentSocketToken === accessToken) {
    return socket;
  }

  if (socket.connected || socket.active) {
    socket.disconnect();
  }

  currentSocketToken = accessToken;
  socket.auth = { token: accessToken };
  socket.connect();
  return socket;
}
