import { io } from 'socket.io-client';

const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const socket = io(socketUrl, {
  autoConnect: false,
  withCredentials: true,
});

let currentSocketToken = null;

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
