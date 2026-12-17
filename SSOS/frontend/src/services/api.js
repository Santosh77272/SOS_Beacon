import axios from 'axios'
import { supabase } from './supabase'

export async function getToken() {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) return null
    return data.session?.access_token || null
  } catch {
    // Don't block API calls when session lookup fails (e.g. offline/Supabase unreachable).
    return null
  }
}

// When no explicit API URL is configured, call the backend on the same host
// the page was opened from. This makes LAN / phone testing work out of the box:
// http://localhost:5173 -> http://localhost:5000/api
// http://192.168.x.x:5173 -> http://192.168.x.x:5000/api
// Previously this was hard-coded to "localhost", which breaks when the app is
// opened on another device (localhost there points at that device, not the PC).
function defaultBaseURL() {
  if (typeof window === 'undefined') return 'http://localhost:5000/api'
  const { protocol, hostname } = window.location
  // HTTPS is required for GPS on a phone/LAN. In that case send API calls
  // through Vite's same-origin /api proxy so the browser never blocks the
  // plain-HTTP backend as mixed content.
  if (protocol === 'https:') return '/api'
  return `http://${hostname || 'localhost'}:5000/api`
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultBaseURL(),
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(
  async (config) => {
    const token = await getToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
  },
  (error) => Promise.reject(error),
)

function normalizeError(error) {
  const data = error.response?.data
  const isNetworkFailure =
    !error.response &&
    (error.code === 'ERR_NETWORK' ||
      /network error|failed to fetch|load failed/i.test(error.message || ''))

  let message = data?.message
  if (!message) {
    if (error.code === 'ECONNABORTED') {
      message = 'The server took too long to respond. Please try again.'
    } else if (isNetworkFailure) {
      message =
        'Cannot reach the SOS Beacon server. Start the backend (backend: npm run dev) and make sure the API URL/proxy is correct.'
    } else {
      message = error.message || 'Something went wrong. Please try again.'
    }
  }

  const normalized = new Error(message)
  normalized.status = error.response?.status || 0
  normalized.details = data?.details || null
  normalized.isNetworkFailure = isNetworkFailure
  return normalized
}

api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeError(error)),
)

export default api
