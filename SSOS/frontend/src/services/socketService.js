import { io } from 'socket.io-client'

// Same origin in dev (Vite proxies /socket.io) and HTTPS production; explicit
// backend URL for plain-HTTP pages (matches api.js defaultBaseURL()).
function computeSocketURL() {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL
  if (typeof window === 'undefined') return 'http://localhost:5000'
  if (window.location.protocol === 'https:') return window.location.origin
  return `http://${window.location.hostname || 'localhost'}:5000`
}

let socket = null
let currentToken = null
// alertId -> Set of callbacks receiving `alert:updated` payloads
const ownerListeners = new Map()
// callbacks receiving `share:updated` payloads
const shareListeners = new Set()

function dispatchOwner(alertId, payload) {
  if (!alertId) return
  const listeners = ownerListeners.get(String(alertId))
  if (!listeners) return
  for (const listener of [...listeners]) listener(payload)
}

function dispatchShare(payload) {
  for (const listener of [...shareListeners]) listener(payload)
}

function createSocket(token) {
  socket = io(computeSocketURL(), {
    ...(token ? { auth: { token } } : {}),
    reconnection: true,
    reconnectionDelay: 4000,
    reconnectionAttempts: 8,
    timeout: 10000,
  })
  socket.on('alert:updated', (payload) => dispatchOwner(payload?.alertId, payload))
  socket.on('alert:canceled', (payload) => {
    dispatchOwner(payload?.alertId, { alertId: payload?.alertId, canceled: true })
  })
  socket.on('share:updated', (payload) => {
    if (payload) dispatchShare(payload)
  })
  socket.on('share:invalid', () => dispatchShare({ invalid: true }))
  socket.on('connect_error', (error) => console.warn('[sockets] connect error:', error.message))
  return socket
}

// Owner sockets carry the Supabase access token; public tracking pages connect
// anonymously and authorize each share-room join with its one-time share token.
export function connectSocket(token) {
  if (socket?.connected && currentToken === (token || null)) return socket
  if (socket) socket.disconnect()
  currentToken = token || null
  return createSocket(token)
}

export function disconnectSocket() {
  if (socket) socket.disconnect()
  socket = null
  currentToken = null
}

export function socketOnOwnerUpdate(alertId, callback) {
  const key = String(alertId)
  const listeners = ownerListeners.get(key) || new Set()
  listeners.add(callback)
  ownerListeners.set(key, listeners)
  return () => listeners.delete(callback)
}

// Real-time push for the alert's owner (latest location, status, liveSharing).
export function socketJoinAlert(alertId) {
  socket?.emit('joinAlert', { alertId: String(alertId) })
}

export function socketLeaveAlert(alertId) {
  socket?.emit('leaveAlert', { alertId: String(alertId) })
}

export function socketJoinShare(token) {
  if (!socket) connectSocket()
  socket?.emit('joinShare', { token })
}

export function socketLeaveShare(token) {
  socket?.emit('leaveShare', { token })
}

// Real-time push to public tracking-share pages (position snapshot).
export function socketOnShareUpdate(callback) {
  shareListeners.add(callback)
  return () => shareListeners.delete(callback)
}
