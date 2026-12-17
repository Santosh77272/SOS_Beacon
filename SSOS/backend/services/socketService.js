const crypto = require('crypto');
const { Server } = require('socket.io');
const env = require('../config/env');
const SOSAlert = require('../models/SOSAlert');
const User = require('../models/User');
const { createSupabaseClient, getPublicClient, runWithClient } = require('../db/supabase');

// Development LAN origins, configured origins, and this app's Vercel previews.
const DEV_ORIGIN =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?$/i;
const VERCEL_PREVIEW_ORIGIN = /^https:\/\/frontend-3pv2-[a-z0-9-]+-bill-flow\.vercel\.app$/i;

let io = null;

function isAllowedOrigin(origin) {
  return (
    env.allowedOrigins.includes(origin) ||
    (env.nodeEnv !== 'production' && DEV_ORIGIN.test(origin)) ||
    VERCEL_PREVIEW_ORIGIN.test(origin)
  );
}

const alertRoom = (alertId) => `alert:${alertId}`;
const shareRoom = (token) => `share:${token}`;

function getLastRecordedAt(alert) {
  const updates = alert.locationUpdates || [];
  if (updates.length) return new Date(updates[updates.length - 1].recordedAt).toISOString();
  if (alert.updatedAt) return new Date(alert.updatedAt).toISOString();
  return new Date().toISOString();
}

// Snapshot pushed to the alert's owner browser.
function buildOwnerUpdate(alert) {
  return {
    alertId: alert.id,
    latitude: alert.latitude,
    longitude: alert.longitude,
    accuracy: alert.accuracy != null ? alert.accuracy : null,
    mapLink: alert.mapLink,
    status: alert.status,
    liveSharing: Boolean(alert.liveSharing),
    capturedAt: getLastRecordedAt(alert),
    locationUpdates: (alert.locationUpdates || []).slice(-20),
  };
}

// Snapshot pushed to the public tracking-share page. Deliberately omits the
// location history and the private data — name + live position only.
function buildShareUpdate(alert) {
  return {
    alertId: alert.id,
    user: alert.shareLabel ? { name: alert.shareLabel } : {},
    latitude: alert.latitude,
    longitude: alert.longitude,
    accuracy: alert.accuracy != null ? alert.accuracy : null,
    capturedAt: getLastRecordedAt(alert),
  };
}

function socketsInRoom(room) {
  if (!io) return [];
  const sockets = [];
  try {
    for (const socket of io.sockets.sockets.values()) {
      if (socket.rooms && socket.rooms.has(room)) sockets.push(socket);
    }
  } catch {
    // io not fully started — nothing to broadcast to.
  }
  return sockets;
}

function connectSockets(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        callback(null, isAllowedOrigin(origin));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      credentials: false,
    },
  });

  // A Supabase access token authenticates owner sockets; public share sockets
  // are separately authorized by their unguessable live-share token.
  io.use(async (socket, next) => {
    const authHeader = socket.request.headers?.authorization || '';
    const token =
      socket.handshake?.auth?.token ||
      (String(authHeader).startsWith('Bearer ') ? String(authHeader).slice(7) : '');
    if (!token) return next();

    try {
      const client = createSupabaseClient(token);
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) return next();
      const user = await runWithClient(client, () => User.findOne({ authUserId: data.user.id }));
      if (user && user.status === 'active') {
        socket.supabaseClient = client;
        socket.userId = user._id;
      }
    } catch (error) {
      console.error('[sockets] authentication failed:', error.message);
    }
    return next();
  });

  io.on('connection', (socket) => {
    socket.on('joinAlert', async (payload) => {
      try {
        const alertId = payload?.alertId;
        if (!alertId || !socket.userId) return;
        // Server re-validates ownership: the socket user must own this alert.
        const alert = await runWithClient(socket.supabaseClient, () =>
          SOSAlert.findOne({ _id: alertId, userId: socket.userId }),
        );
        if (!alert || alert.status === 'resolved') return;
        socket.join(alertRoom(alert.id));
        // Immediate snapshot so the owner sees the current fix right away.
        socket.emit('alert:updated', buildOwnerUpdate(alert));
      } catch (error) {
        console.error('[sockets] joinAlert failed:', error.message);
      }
    });

    socket.on('leaveAlert', (payload) => {
      const alertId = payload?.alertId;
      if (alertId) socket.leave(alertRoom(alertId));
    });

    socket.on('joinShare', async (payload) => {
      try {
        const token = payload?.token;
        if (!token) {
          socket.emit('share:invalid');
          return;
        }
        const { data, error } = await getPublicClient().rpc('get_public_shared_alert', {
          p_token: token,
        });
        if (error) throw error;
        const row = data?.[0];
        if (!row) {
          socket.emit('share:invalid');
          return;
        }
        const alert = {
          id: row.id,
          status: row.status,
          shareLabel: row.share_label,
          latitude: row.latitude,
          longitude: row.longitude,
          accuracy: row.accuracy,
          locationUpdates: row.location_updates,
          updatedAt: row.updated_at,
        };
        socket.join(shareRoom(token));
        socket.emit('share:joined', {
          alertId: alert.id,
          user: alert.shareLabel ? { name: alert.shareLabel } : {},
        });
        socket.emit('share:updated', buildShareUpdate(alert));
      } catch (error) {
        console.error('[sockets] joinShare failed:', error.message);
      }
    });

    socket.on('leaveShare', (payload) => {
      const token = payload?.token;
      if (token) socket.leave(shareRoom(token));
    });
  });

  io.on('error', (error) => console.error('[sockets] io error:', error));
  console.log('[sockets] real-time tracking enabled');
  return io;
}

// 192-bit random, only for the lifetime of an active alert.
function generateShareToken() {
  let token = '';
  while (token.length < 40) token = crypto.randomBytes(24).toString('hex');
  return token;
}

function broadcastOwnerUpdate(alert) {
  if (!io || !alert) return;
  io.to(alertRoom(alert.id)).emit('alert:updated', buildOwnerUpdate(alert));
}

function broadcastShareUpdate(alert) {
  if (!io || !alert) return;
  const token = alert.liveShareToken;
  if (!token) return;
  io.to(shareRoom(token)).emit('share:updated', buildShareUpdate(alert));
}

function broadcastOwnerCanceled(alert) {
  if (!io || !alert) return;
  io.to(alertRoom(alert.id)).emit('alert:canceled', { alertId: alert.id });
}

function leaveShareRoom(alert) {
  if (!io || !alert) return;
  const room = shareRoom(alert.liveShareToken);
  for (const socket of socketsInRoom(room)) socket.leave(room);
}

module.exports = {
  connectSockets,
  generateShareToken,
  broadcastOwnerUpdate,
  broadcastShareUpdate,
  broadcastOwnerCanceled,
  leaveShareRoom,
  getIO: () => io,
  DEV_ORIGIN,
  isAllowedOrigin,
};
