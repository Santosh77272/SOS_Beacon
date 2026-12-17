import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Crosshair, Link as LinkIcon, Link2, RefreshCw } from 'lucide-react'
import LiveMap from '../components/common/LiveMap'
import api from '../services/api'
import {
  connectSocket,
  socketJoinShare,
  socketLeaveShare,
  socketOnShareUpdate,
} from '../services/socketService'
import { getAccuracyLevel } from '../utils/gpsAccuracy'

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-theme p-3 text-center">
      <p className="text-[10px] uppercase tracking-wider text-faint">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold">{value}</p>
    </div>
  )
}

/**
 * Public live-tracking page opened by trusted contacts.
 *
 * - Token from the URL query authenticates every view (REST + socket).
 * - The owner's open pages push updates via Socket.IO (`share:updated`);
 *   the REST poll is the fallback while the page is open.
 * - Stops the socket room when the tab closes.
 */
export default function TrackingSharePage() {
  const { alertId } = useParams()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [share, setShare] = useState(null)
  const [status, setStatus] = useState(token ? 'loading' : 'error')

  const fetchShare = useCallback(async () => {
    if (!token) return
    try {
      const { data } = await api.get(`/sos/${alertId}/live-location`, { params: { token } })
      setShare(data.share)
      setStatus('ready')
    } catch {
      setShare(null)
      setStatus('error')
    }
  }, [alertId, token])

  useEffect(() => {
    if (!token) return undefined
    let cancelled = false

    // Live push — no auth needed; the token is the credential.
    connectSocket(null)
    const unsubSocket = socketOnShareUpdate((payload) => {
      if (cancelled) return
      if (payload?.alertId && payload.alertId !== alertId) return
      setShare((current) => ({
        ...(current || {}),
        user: payload.user?.name ? { name: payload.user.name } : current?.user || {},
        alertId: payload.alertId || current?.alertId,
        latitude: payload.latitude,
        longitude: payload.longitude,
        accuracy: payload.accuracy ?? null,
        capturedAt: payload.capturedAt || current?.capturedAt || new Date().toISOString(),
      }))
    })
    socketJoinShare(token)

    fetchShare()
    const poll = setInterval(fetchShare, 3000)

    return () => {
      cancelled = true
      clearInterval(poll)
      unsubSocket()
      socketLeaveShare(token)
    }
  }, [alertId, token, fetchShare])

  useEffect(() => {
    if (status === 'ready' && share?.user?.name) {
      document.title = `Live Location — ${share.user.name}`
    }
  }, [status, share])

  if (!token || status === 'error') {
    return (
      <div className="glass mx-auto max-w-md space-y-4 p-8 text-center sm:p-10">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-muted">
          <Link2 size={22} />
        </div>
        <p className="text-sm font-semibold">This live tracking link is no longer available</p>
        <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted">
          The link may have expired, the emergency alert has ended, or it was shared by mistake.
        </p>
        <Link to="/" className="btn btn-ghost mt-2 !py-2 !text-xs">
          Return to home
        </Link>
      </div>
    )
  }

  const level = getAccuracyLevel(share?.accuracy)
  const levelText = Number.isFinite(Number(share?.accuracy))
    ? `± ${Math.round(share.accuracy)} m · ${level.label}`
    : `${level.label}`

  return (
    <div className="space-y-5">
      <div className="glass flex items-center justify-between gap-4 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Crosshair size={18} className="text-brand-500" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wider">
              Live Location — {share?.user?.name || '…'}
            </p>
            <p className="text-xs text-muted">Tracking updates while the alert is active</p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost !px-3 !py-2 !text-xs" onClick={fetchShare} disabled={status !== 'ready'}>
          <RefreshCw size={13} className={status !== 'ready' ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {status === 'loading' || !share ? (
        <div className="glass flex flex-col items-center gap-3 p-8 text-center">
          <LinkIcon size={20} className="text-faint" />
          <p className="text-sm text-muted">Loading live location…</p>
        </div>
      ) : (
        <>
          <LiveMap latitude={share.latitude} longitude={share.longitude} live className="h-72 sm:h-80" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Info label="Latitude" value={share.latitude?.toFixed(6)} />
            <Info label="Longitude" value={share.longitude?.toFixed(6)} />
            <Info label="Accuracy" value={levelText} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-muted">
              Last updated:{' '}
              {share.capturedAt ? new Date(share.capturedAt).toLocaleString() : '—'}
              {share.locationUpdates?.length ? ` · ${share.locationUpdates.length} updates` : ''}
            </p>
            {share.mapLink && (
              <a
                href={share.mapLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-500 hover:underline"
              >
                Open in Google Maps <ArrowRight size={13} />
              </a>
            )}
          </div>
        </>
      )}
    </div>
  )
}
