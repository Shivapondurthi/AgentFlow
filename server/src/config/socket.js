/**
 * Socket.IO transport layer.
 *
 * Real-time streaming is a FEATURE, not a boot requirement. If socket.io is
 * not installed, the API must still start and serve every REST route — the
 * live timeline simply degrades to poll-on-load. This mirrors the graceful
 * degradation already used for Supabase (config/db.js) and planned for Redis
 * (queues/executionQueue.js): a missing optional dependency must never take
 * the whole server down.
 *
 * Emitters are safe no-ops when the transport is unavailable, so callers never
 * need to guard their calls.
 */
const jwt = require('jsonwebtoken');
const env = require('./env');

let io = null;
let unavailableReason = null;

/**
 * Resolve socket.io lazily so a missing module is a degraded feature rather
 * than a crash at require time.
 */
const loadSocketServer = () => {
  try {
    return require('socket.io').Server;
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && /socket\.io/.test(err.message)) {
      unavailableReason = 'socket.io is not installed — run `npm install` in server/';
      return null;
    }
    throw err;
  }
};

const initSocket = (httpServer) => {
  const SocketServer = loadSocketServer();

  if (!SocketServer) {
    console.warn(`[socket] real-time disabled: ${unavailableReason}`);
    return null;
  }

  io = new SocketServer(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers.authorization?.replace('Bearer ', '');
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, env.jwtSecret);
      socket.data.userId = decoded.id || decoded.sub;
      return next();
    } catch (err) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    socket.join(`user:${userId}`);

    socket.on('execution:subscribe', (executionId) => {
      if (typeof executionId === 'string' && executionId.length > 0) {
        socket.join(`execution:${executionId}`);
      }
    });

    socket.on('execution:unsubscribe', (executionId) => {
      if (typeof executionId === 'string' && executionId.length > 0) {
        socket.leave(`execution:${executionId}`);
      }
    });
  });

  console.log('[socket] real-time enabled');
  return io;
};

/**
 * Broadcast one agent timeline event to everyone watching this execution.
 * Shape must match the agent event contract in COMPLETION_PLAN.md §4.
 */
const emitAgentEvent = (executionId, event) => {
  if (!io) return false;
  io.to(`execution:${executionId}`).emit('agent:event', event);
  return true;
};

const emitUserNotification = (userId, notification) => {
  if (!io) return false;
  io.to(`user:${userId}`).emit('notification:new', notification);
  return true;
};

const isRealtimeEnabled = () => io !== null;

/**
 * Reported by GET /api/health and surfaced on /settings so a silently
 * disabled transport is always visible rather than mysterious.
 */
const realtimeStatus = () => ({
  enabled: io !== null,
  reason: io !== null ? null : unavailableReason || 'not initialised',
});

const getIo = () => io;

module.exports = {
  initSocket,
  emitAgentEvent,
  emitUserNotification,
  isRealtimeEnabled,
  realtimeStatus,
  getIo,
};
