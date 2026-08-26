import { io } from 'socket.io-client';
import useAuthStore from '@/store/authStore';

let socket = null;

/**
 * Lazily connects the Socket.IO client using the persisted JWT.
 * Used from Phase 4/6 for live agent event streaming.
 */
export const getSocket = () => {
  if (typeof window === 'undefined') return null;
  const token = useAuthStore.getState().token;
  if (!token) return null;
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
};

export const subscribeToExecution = (executionId, onAgentEvent) => {
  const s = getSocket();
  if (!s) return () => {};
  s.emit('execution:subscribe', executionId);
  s.on('agent:event', onAgentEvent);
  return () => {
    s.off('agent:event', onAgentEvent);
    s.emit('execution:unsubscribe', executionId);
  };
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
