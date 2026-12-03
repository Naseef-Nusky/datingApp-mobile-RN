import { io, type Socket } from 'socket.io-client';
import { getApiBaseUrl } from '../config';
import { getToken } from './client';

let socket: Socket | null = null;
let socketBaseUrl: string | null = null;

/** Shared Socket.IO client — same host as active API (follows CRM DB mode). */
export async function getAppSocket(): Promise<Socket> {
  const base = getApiBaseUrl();
  const token = await getToken();

  if (socket && socketBaseUrl !== base) {
    disconnectAppSocket();
  }

  if (socket?.connected) return socket;

  if (!socket) {
    socketBaseUrl = base;
    socket = io(base, {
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
  socketBaseUrl = null;
}
