import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  LoaderCircle,
  MapPin,
  Navigation,
  Radio,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { toast } from 'react-toastify'
import Modal from '../common/Modal'
import LiveMap from '../common/LiveMap'
import Spinner from '../common/Spinner'
import StatusBadge from '../common/StatusBadge'
import { useSOS } from '../../context/SOSContext'
import {
  GPS_MESSAGES,
  getAccuracyLevel,
  isLowAccuracy,
  isValidAccuracy,
} from '../../utils/gpsAccuracy'

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

export default function SOSModal() {
  const sos = useSOS()
  const { phase } = sos
  const open = phase !== 'idle'
  const accuracy = sos.location?.accuracy
  const accuracyLevel = getAccuracyLevel(accuracy)
  const lowAccuracy = isLowAccuracy(accuracy)
  const [linkCopied, setLinkCopied] = useState(false)

  const copyTrackingLink = async () => {
    const url = sos.activeAlert?.liveShareUrl
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      toast.success('Live tracking link copied to clipboard.')
    } catch {
      toast.error('Could not copy the link. Copy it from the dashboard instead.')
    }
  }

  const handleClose = () => {
    if (phase === 'confirm') sos.cancelSOS()
    else if (phase === 'result') sos.dismissSOS()
  }

  const closable = phase === 'confirm' || phase === 'result'

  return (
    <Modal
      open={open}
      onClose={closable ? handleClose : undefined}
      title={
        phase === 'result'
          ? sos.result?.allFailed
            ? 'SMS submission failed'
            : 'Emergency alert submitted'
          : phase === 'confirm'
            ? 'Confirm emergency alert'
            : phase === 'sending'
              ? 'Sending emergency alerts'
              : 'Locating you'
      }
      subtitle={
        phase === 'confirm'
          ? 'Review your location, then cancel if this was accidental.'
          : undefined
      }
    >
      {phase === 'locating' && (
        <div className="flex flex-col items-center py-6 text-center">
          <LoaderCircle size={46} className="animate-spin text-brand-500" />
          <p className="mt-5 text-sm font-medium">{GPS_MESSAGES.searching}</p>
          <p className="mt-1 text-xs text-muted">
            Looking for a fresh GPS fix for up to 3 seconds.
          </p>
          {sos.liveAccuracy !== null && (
            <p className="mt-3 rounded-lg border border-theme px-3 py-1.5 text-xs">
              Current accuracy: <strong>± {sos.liveAccuracy} m</strong>
              {sos.samples > 0 && <span className="text-muted"> · {sos.samples} fix(es)</span>}
            </p>
          )}
          {sos.liveAccuracy > 1000 && (
            <p className="mt-2 max-w-sm text-xs text-brand-500">
              Your device is returning a very coarse location. If accuracy stays above 30 m, you will be asked
              before sending. Enable precise location and try outdoors for a better fix.
            </p>
          )}
          {sos.error && <p className="mt-3 text-xs font-semibold text-brand-500">{sos.error}</p>}
          <button type="button" className="btn btn-ghost mt-5 !py-2 !text-xs" onClick={sos.cancelSOS}>
            Cancel SOS
          </button>
        </div>
      )}

      {phase === 'confirm' && (
        <div>
          <div className="flex flex-col items-center rounded-2xl border border-brand-500/25 bg-brand-500/8 px-5 py-6 text-center">
            <p className="text-sm font-semibold">
              {lowAccuracy
                ? 'Review your location before sending'
                : 'Sending now using your fresh GPS fix'}
            </p>
            <p className="mt-1 text-xs text-muted">
              {lowAccuracy
                ? 'Nothing is sent automatically at low accuracy.'
                : 'The alert is sent immediately when GPS accuracy is acceptable.'}
            </p>
          </div>

          {lowAccuracy && (
            <div className="mt-4 flex gap-2 rounded-xl border border-brand-500/30 bg-brand-500/8 p-3 text-xs text-brand-500">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{accuracyLevel.message}</p>
                <p className="mt-1">
                  {isValidAccuracy(accuracy)
                    ? `Current accuracy: ± ${Math.round(accuracy)} m. Retry GPS or explicitly confirm the approximate location.`
                    : 'No valid accuracy reading was received. Retry GPS; SOS cannot be sent without it.'}
                </p>
              </div>
            </div>
          )}

          <div className="mt-4 divide-y divide-[var(--border)] rounded-2xl border border-theme px-4">
            <Row label="GPS signal" value={accuracyLevel.message} />
            <Row
              label="Latitude"
              value={sos.location?.latitude?.toFixed(6) ?? '—'}
            />
            <Row
              label="Longitude"
              value={sos.location?.longitude?.toFixed(6) ?? '—'}
            />
            <Row
              label="Accuracy"
              value={
                isValidAccuracy(accuracy)
                  ? `± ${Math.round(accuracy)} m · ${accuracyLevel.label}`
                  : 'Unknown'
              }
            />
            <Row label="Altitude" value={Number.isFinite(Number(sos.location?.altitude)) ? `${Math.round(sos.location.altitude)} m` : '—'} />
            <Row label="Speed" value={Number.isFinite(Number(sos.location?.speed)) ? `${Math.round(sos.location.speed)} m/s` : '—'} />
            <Row label="Heading" value={Number.isFinite(Number(sos.location?.heading)) ? `${Math.round(sos.location.heading)}°` : '—'} />
            <Row label="Captured at" value={sos.location ? new Date(sos.location.capturedAt).toLocaleString() : '—'} />
          </div>

          {sos.location && (
            <>
              <div className="mt-3">
                <LiveMap
                  latitude={sos.location.latitude}
                  longitude={sos.location.longitude}
                  live
                  className="h-44 sm:h-52"
                />
              </div>
              <a
                href={sos.location.mapLink}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-500 hover:underline"
              >
                <MapPin size={14} /> Open in Google Maps
              </a>
            </>
          )}

          <div className="mt-6 flex gap-3">
            <button type="button" className="btn btn-ghost flex-1" onClick={sos.cancelSOS}>
              Cancel SOS
            </button>
            <button type="button" className="btn btn-soft flex-1" onClick={sos.retryLocation}>
              <Radio size={14} /> Retry GPS
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary mt-3 w-full"
            disabled={!isValidAccuracy(accuracy)}
            onClick={() => sos.confirmSOS({ allowLowAccuracy: lowAccuracy })}
          >
            {!isValidAccuracy(accuracy)
              ? 'Retry GPS for a valid accuracy reading'
              : lowAccuracy
                ? 'Send SOS anyway'
                : 'Send SOS'}
          </button>
        </div>
      )}

      {phase === 'sending' && (
        <div className="flex flex-col items-center py-6 text-center">
          <Spinner size={44} />
          <p className="mt-5 text-sm font-medium">Sending GPS coordinates and SMS alerts…</p>
          <p className="mt-1 text-sm text-muted">Please keep this page open for a moment.</p>
        </div>
      )}

      {phase === 'result' && sos.result && (
        <div>
          <div
            className={`flex gap-3 rounded-2xl border p-4 ${
              sos.result.allFailed
                ? 'border-brand-500/30 bg-brand-500/8'
                : 'border-emerald-500/25 bg-emerald-500/8'
            }`}
          >
            {sos.result.allFailed ? (
              <XCircle className="mt-0.5 shrink-0 text-brand-500" size={22} />
            ) : (
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-500" size={22} />
            )}
            <div>
              <p className="text-sm font-semibold">{sos.result.message}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {sos.result.provider === 'mock'
                  ? 'Mock SMS mode is enabled. No text was sent to the contact phone. Configure a real SMS provider on the backend to deliver alerts.'
                  : <>SMS requests were submitted to the <strong>{sos.result.provider}</strong> provider. Delivery is only confirmed when the provider sends a status callback — a queued or sent status does not mean the message reached a phone.</>}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-theme p-3">
              <p className="text-xl font-bold text-emerald-500">{sos.result.summary?.submitted ?? 0}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Submitted</p>
            </div>
            <div className="rounded-xl border border-theme p-3">
              <p className="text-xl font-bold text-brand-500">{sos.result.summary?.failed ?? 0}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Failed</p>
            </div>
            <div className="rounded-xl border border-theme p-3">
              <p className="text-xl font-bold text-sky-500">{sos.result.summary?.delivered ?? 0}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Delivered</p>
            </div>
          </div>

          <div className="mt-4">
            <p className="label">Per-contact status</p>
            <div className="space-y-2">
              {sos.result.notifications?.map((item) => (
                <div
                  key={item.contactId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-theme px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">Trusted contact</p>
                    <p className="truncate text-xs text-muted">{item.phone}</p>
                    {item.error && <p className="mt-1 text-xs text-brand-500">{item.error}</p>}
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))}
            </div>
          </div>

          {sos.activeAlert?.status === 'active' && (
            <div className="mt-4 rounded-2xl border border-sky-500/25 bg-sky-500/8 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-sky-500">
                <Radio size={16} /> Live location sharing
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Starts automatically after an SOS and updates while the alert is active and this tab stays open.
                It does not work in the background on most browsers.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!sos.liveSharing ? (
                  <button type="button" className="btn btn-soft !py-2 !text-xs" onClick={sos.enableLiveSharing}>
                    <Navigation size={14} /> Start sharing
                  </button>
                ) : (
                  <button type="button" className="btn btn-ghost !py-2 !text-xs" onClick={sos.disableLiveSharing}>
                    Pause sharing
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost !py-2 !text-xs text-brand-500"
                  onClick={() => {
                    if (window.confirm('Cancel this active alert and notify your contacts?')) {
                      sos.cancelActiveAlert()
                    }
                  }}
                >
                  <ShieldAlert size={14} /> Cancel alert
                </button>
              </div>
            </div>
          )}

          {sos.error && (
            <div className="mt-3 flex gap-2 rounded-xl border border-brand-500/30 bg-brand-500/8 p-3 text-xs text-brand-500">
              <AlertTriangle size={16} className="shrink-0" /> {sos.error}
            </div>
          )}

          {sos.liveSharing && (
            <p className="mt-3 text-xs text-muted">
              Sharing continues while the alert is active and this tab stays open.
            </p>
          )}

          {sos.activeAlert?.liveShareUrl && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-theme px-3 py-2.5">
              <div className="flex items-center gap-2 text-xs text-muted">
                <Copy size={14} className="shrink-0 text-faint" />
                <span>Live location tracking link for your contacts</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost !px-3 !py-1.5 !text-xs"
                onClick={copyTrackingLink}
              >
                {linkCopied ? <Check size={13} /> : <Copy size={13} />}
                {linkCopied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              className="btn btn-primary"
              onClick={sos.dismissSOS}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
