import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Clock3,
  ExternalLink,
  LoaderCircle,
  MapPin,
  Navigation,
  Radio,
  RotateCcw,
  ShieldAlert,
  Siren,
} from 'lucide-react'
import SOSButton from '../components/sos/SOSButton'
import LocationPanel from '../components/sos/LocationPanel'
import ShakePanel from '../components/sos/ShakePanel'
import MapEmbed from '../components/common/MapEmbed'
import StatusBadge from '../components/common/StatusBadge'
import { useSOS } from '../context/SOSContext'

export default function EmergencyPage() {
  const sos = useSOS()
  const busy = ['locating', 'confirm', 'sending'].includes(sos.phase)
  const alert = sos.activeAlert

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">SOS Emergency</h2>
        <p className="mt-1 text-sm text-muted">
          A fresh GPS fix is captured for up to 3 seconds. Acceptable fixes send immediately; coarse fixes require your confirmation.
        </p>
      </div>

      <section className="glass relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/8 blur-3xl" />
        <div className="relative flex flex-col items-center text-center">
          <span className="badge border-brand-500/30 bg-brand-500/8 text-brand-500">
            <Siren size={12} /> Manual emergency activation
          </span>
          <div className="mt-6">
            <SOSButton
              onClick={() => sos.startSOS('manual')}
              disabled={busy || alert?.status === 'active'}
              loading={sos.phase === 'sending'}
            />
          </div>
          <p className="mt-4 max-w-md text-sm text-muted">
            {alert?.status === 'active'
              ? 'You have an active alert. Manage it in the panel below.'
              : busy
                ? 'Review and confirm if GPS accuracy is too low.'
                : 'SOS sends immediately after an acceptable fresh GPS fix.'}
          </p>
          {sos.error && (
            <div className="mt-4 flex max-w-lg items-start gap-2 rounded-xl border border-brand-500/30 bg-brand-500/8 p-3 text-left text-xs text-brand-500">
              <AlertTriangle size={16} className="shrink-0" /> {sos.error}
            </div>
          )}
          {alert && alert.status !== 'active' && (
            <button type="button" className="btn btn-ghost mt-4 !text-xs" onClick={() => sos.resetSOS()}>
              <RotateCcw size={14} /> Prepare a new alert
            </button>
          )}
        </div>
      </section>

      {alert && (
        <section className="glass overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              {alert.status === 'active' ? (
                <Radio size={18} className="text-emerald-500" />
              ) : (
                <ShieldAlert size={18} className="text-muted" />
              )}
              <h2 className="text-sm font-bold uppercase tracking-wider">Active alert status</h2>
            </div>
            <StatusBadge status={alert.status} />
          </div>
          <div className="grid gap-5 border-t border-theme p-5 sm:p-6 lg:grid-cols-[1fr_1fr]">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">Alert ID</p>
                  <p className="mt-1 truncate font-mono text-xs font-semibold">{alert.id}</p>
                </div>
                <div className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">Triggered by</p>
                  <p className="mt-1 font-semibold capitalize">{alert.trigger}</p>
                </div>
                <div className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">Submitted SMS</p>
                  <p className="mt-1 font-semibold">{alert.summary?.submitted || 0}</p>
                </div>
                <div className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">Failed SMS</p>
                  <p className="mt-1 font-semibold text-brand-500">{alert.summary?.failed || 0}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted">
                <Clock3 size={14} /> {new Date(alert.createdAt).toLocaleString()}
              </div>
              <a
                href={alert.mapLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline"
              >
                <MapPin size={14} /> View location <ExternalLink size={12} />
              </a>

              {alert.status === 'active' && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {!sos.liveSharing ? (
                    <button type="button" className="btn btn-soft !py-2 !text-xs" onClick={sos.enableLiveSharing}>
                      <Navigation size={14} /> Start live location
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost !py-2 !text-xs" onClick={sos.disableLiveSharing}>
                      Pause live location
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 !text-xs text-brand-500"
                    onClick={() => {
                      if (window.confirm('Cancel this alert and notify your contacts?')) sos.cancelActiveAlert()
                    }}
                  >
                    <ShieldAlert size={14} /> Cancel alert
                  </button>
                </div>
              )}
              {sos.liveSharing && (
                <p className="rounded-xl border border-sky-500/25 bg-sky-500/8 p-2.5 text-xs text-sky-500">
                  Sharing position every 20 seconds while this tab stays open. Background tracking is
                  not supported by most browsers.
                </p>
              )}
            </div>
            <MapEmbed latitude={alert.latitude} longitude={alert.longitude} className="h-64" />
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <LocationPanel />
        <ShakePanel />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme bg-[var(--surface)] p-4 text-xs text-muted">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-500" />
          This prototype is not connected to emergency services. Call your local emergency number in
          real emergencies.
        </div>
        <Link to="/history" className="font-semibold text-brand-500 hover:underline">
          View SOS history →
        </Link>
      </div>

      {sos.phase === 'sending' && (
        <div className="flex items-center gap-2 text-sm text-brand-500">
          <LoaderCircle size={16} className="animate-spin" /> Sending emergency alerts…
        </div>
      )}
    </div>
  )
}
