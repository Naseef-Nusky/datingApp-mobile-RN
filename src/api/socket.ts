import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../config';
import { getToken } from './client';

let socket: Socket | null = null;

/** Shared Socket.IO client — same server as dating frontend. */
export async function getAppSocket(): Promise<Socket> {
  if (socket?.connected) return socket;

  const token = await getToken();
  if (!socket) {
    socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: false,
      auth: token ? { token } : undefined,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelayMax: 5000,
    });
  } else if (token) {
    socket.auth = { token };
  }

  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function joinUserRoom(userId: string) {
  if (!userId || !socket?.connected) return;
  socket.emit('join-room', String(userId));
}

export function disconnectAppSocket() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}
