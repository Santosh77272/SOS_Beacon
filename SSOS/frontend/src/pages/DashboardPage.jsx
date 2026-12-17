import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Crosshair,
  History,
  MapPin,
  MessageSquareText,
  PhoneCall,
  ShieldCheck,
  Siren,
  UsersRound,
  XCircle,
} from 'lucide-react'
import { toast } from 'react-toastify'
import SOSButton from '../components/sos/SOSButton'
import LocationPanel from '../components/sos/LocationPanel'
import LiveMap from '../components/common/LiveMap'
import StatusBadge from '../components/common/StatusBadge'
import { useSOS } from '../context/SOSContext'
import { contactService } from '../services/contactService'
import { sosService } from '../services/sosService'
import { dataService } from '../services/dataService'
import { getAccuracyLevel } from '../utils/gpsAccuracy'

function StatCard({ icon: Icon, label, value, hint, color = 'text-brand-500' }) {
  return (
    <div className="glass card-hover flex items-center gap-4 p-5">
      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 ${color}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-black leading-tight">{value}</p>
        <p className="truncate text-xs font-semibold text-muted">{label}</p>
        {hint && <p className="truncate text-[10px] text-faint">{hint}</p>}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { startSOS, phase, location, status: geoStatus, activeAlert, enableDashboardTracking, disableDashboardTracking } = useSOS()
  const [contacts, setContacts] = useState([])
  const [alerts, setAlerts] = useState([])
  const [notifications, setNotifications] = useState([])
  const [stats, setStats] = useState({ total: 0, active: 0, delivered: 0, failed: 0 })
  const [loading, setLoading] = useState(true)
  const [linkCopied, setLinkCopied] = useState(false)

  // Passive display tracking: watchPosition keeps the map marker moving while
  // the dashboard is open. Nothing is uploaded anywhere unless SOS or live
  // sharing is started.
  useEffect(() => {
    enableDashboardTracking()
    return () => disableDashboardTracking()
  }, [enableDashboardTracking, disableDashboardTracking])

  const copyTrackingLink = async () => {
    const url = activeAlert?.liveShareUrl
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      toast.success('Live tracking link copied to clipboard.')
    } catch {
      toast.error('Could not copy the link. Copy it from the SOS dialog instead.')
    }
  }

  const load = useCallback(async () => {
    try {
      const [contactData, alertData, notificationData] = await Promise.all([
        contactService.list(),
        sosService.history({ limit: 6 }),
        dataService.notifications({ limit: 5 }),
      ])
      setContacts(contactData.contacts)
      setAlerts(alertData.alerts)
      setNotifications(notificationData.notifications)
      setStats({
        total: alertData.total,
        active: alertData.alerts.filter((a) => a.status === 'active').length,
        delivered: alertData.alerts.reduce((sum, a) => sum + (a.summary?.delivered || 0), 0),
        failed: alertData.alerts.reduce((sum, a) => sum + (a.summary?.failed || 0), 0),
      })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load, activeAlert?.id])

  const consentedCount = contacts.filter((c) => c.consent).length
  const busy = ['locating', 'confirm', 'sending'].includes(phase)
  const handleStartSOS = () => {
    if (consentedCount === 0) {
      toast.info('Add an emergency contact number before sending SOS.')
      navigate('/contacts', { state: { addForSOS: true, returnToDashboard: true } })
      return
    }
    startSOS('manual')
  }

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
            })}
          </p>
          <h2 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
            Your safety dashboard
          </h2>
          <p className="mt-1 text-sm text-muted">
            Your safety network is ready. Press the SOS button when you need help.
          </p>
        </div>
        <span className="badge w-fit border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
          <span className="h-1.5 w-1.5 rounded-full bg-current" /> System online
        </span>
      </div>

      {/* Main SOS area */}
      <section className="glass relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto_1fr]">
          <div className="text-center lg:text-left">
            <span className="badge border-brand-500/30 bg-brand-500/8 text-brand-500">
              <Siren size={12} /> Emergency button
            </span>
            <h3 className="mt-4 text-xl font-black sm:text-2xl">Need help right now?</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted lg:mx-0">
              {consentedCount === 0
                ? 'Add an emergency contact first. SOS will send your fresh GPS location to them by SMS.'
                : 'Press the button to capture your GPS location and alert every saved emergency contact. Acceptable fresh fixes send immediately; coarse fixes require your confirmation.'}
            </p>
            <button
              type="button"
              onClick={handleStartSOS}
              disabled={busy || loading}
              className="btn btn-primary mt-5 w-full sm:w-auto"
            >
              {consentedCount === 0 ? 'Add emergency contact' : 'Activate SOS workflow'} <ArrowRight size={16} />
            </button>
          </div>

          <div className="flex justify-center">
            <SOSButton onClick={handleStartSOS} disabled={busy || loading} loading={phase === 'sending'} />
          </div>

          <div className="space-y-3">
            <div className="glass card-hover flex items-center gap-3 p-4">
              <Crosshair size={18} className={geoStatus === 'ready' ? 'text-emerald-500' : 'text-amber-500'} />
              <div>
                <p className="text-xs font-semibold">GPS permission</p>
                <p className="text-xs text-muted">
                  {geoStatus === 'ready' ? 'Location captured' : geoStatus === 'error' ? 'Permission issue' : 'Not yet requested'}
                </p>
              </div>
            </div>
            <div className="glass card-hover flex items-center gap-3 p-4">
              <UsersRound size={18} className="text-sky-500" />
              <div>
                <p className="text-xs font-semibold">{consentedCount} contact{consentedCount === 1 ? '' : 's'} ready</p>
                <p className="text-xs text-muted">Ready to receive alerts</p>
              </div>
            </div>
            <div className="glass card-hover flex items-center gap-3 p-4">
              <MessageSquareText size={18} className="text-violet-500" />
              <div>
                <p className="text-xs font-semibold">{stats.delivered} delivered / {stats.failed} failed</p>
                <p className="text-xs text-muted">SMS delivery callbacks</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={History} label="Total SOS alerts" value={loading ? '—' : stats.total} hint="Your lifetime alerts" />
        <StatCard icon={Siren} label="Active emergencies" value={stats.active} color="text-amber-500" hint="Currently open" />
        <StatCard icon={UsersRound} label="Emergency contacts" value={contacts.length} color="text-sky-500" hint={`${consentedCount} consented for SOS`} />
        <StatCard icon={CheckCircle2} label="Session" value="Private" color="text-emerald-500" hint="No profile name required" />
      </div>

      {/* Location + map */}
      <div className="grid gap-6 lg:grid-cols-2">
        <LocationPanel />

        <section className="glass card-hover overflow-hidden">
          <div className="flex items-center justify-between p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-brand-500" />
              <h2 className="text-sm font-bold uppercase tracking-wider">Location map</h2>
            </div>
            {location && <StatusBadge status="active" label="GPS active" />}
          </div>
          {location ? (
            <div className="space-y-3 px-5 pb-5 sm:px-6 sm:pb-6">
              <LiveMap
                latitude={location.latitude}
                longitude={location.longitude}
                live
                className="h-64"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    getAccuracyLevel(location.accuracy).key === 'high'
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : getAccuracyLevel(location.accuracy).key === 'good'
                        ? 'bg-amber-500/10 text-amber-500'
                        : 'bg-brand-500/10 text-brand-500'
                  }`}
                >
                  {getAccuracyLevel(location.accuracy).label}
                  {Number.isFinite(Number(location.accuracy))
                    ? ` · ± ${Math.round(location.accuracy)} m`
                    : ' · unknown'}
                </span>
                {activeAlert?.liveShareUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost !px-3 !py-1 !text-xs"
                    onClick={copyTrackingLink}
                  >
                    {linkCopied ? <Check size={13} /> : <Copy size={13} />}
                    {linkCopied ? 'Copied' : 'Copy live tracking link'}
                  </button>
                )}
              </div>
              <a
                href={location.mapLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline"
              >
                Open exact location in Google Maps <ArrowRight size={13} />
              </a>
            </div>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center gap-2 border-t border-theme text-center">
              <MapPin size={30} className="text-faint" />
              <p className="text-sm text-muted">No location to display yet</p>
              <p className="max-w-xs text-xs text-faint">Capture your GPS location to see it on the map.</p>
            </div>
          )}
        </section>
      </div>

      {/* Recent history + trusted numbers */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="glass overflow-hidden">
          <div className="flex items-center justify-between p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <History size={18} className="text-brand-500" />
              <h2 className="text-sm font-bold uppercase tracking-wider">Recent emergency history</h2>
            </div>
            <Link to="/history" className="flex items-center gap-1 text-xs font-semibold text-brand-500 hover:underline">
              View all <ArrowRight size={13} />
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)] border-t border-theme">
            {alerts.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-muted">No SOS alerts yet. Your history will appear here.</p>
            )}
            {alerts.map((alert) => (
              <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className={`grid h-9 w-9 place-items-center rounded-xl ${
                    alert.status === 'active' ? 'bg-amber-500/10 text-amber-500' : 'bg-white/5 text-muted'
                  }`}>
                    {alert.status === 'cancelled' ? <XCircle size={17} /> : <Siren size={17} />}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted">
                      <Clock3 size={12} /> {new Date(alert.createdAt).toLocaleString()} · {alert.trigger}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden text-xs text-muted sm:inline">
                    {alert.summary?.submitted || 0} sent · {alert.summary?.failed || 0} failed
                  </span>
                  <StatusBadge status={alert.status} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass card-hover p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <UsersRound size={18} className="text-brand-500" />
              <h2 className="text-sm font-bold uppercase tracking-wider">Trusted numbers</h2>
            </div>
            <Link to="/contacts" className="text-xs font-semibold text-brand-500 hover:underline">
              Manage
            </Link>
          </div>
          {contacts.length ? (
            <div className="mt-4 space-y-2">
              {contacts.map((contact) => (
                <div key={contact.id} className="flex items-center justify-between gap-3 rounded-xl border border-theme p-3">
                  <span className="flex min-w-0 items-center gap-2 truncate text-sm font-medium">
                    <PhoneCall size={14} className="shrink-0 text-muted" />
                    {contact.phone}
                  </span>
                  <span className={`badge shrink-0 ${contact.consent ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500' : 'border-theme text-muted'}`}>
                    {contact.consent ? 'Ready' : 'No consent'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Add a trusted number to receive your SOS location by SMS.</p>
          )}
        </section>
      </div>

      {/* Notification records loaded from Supabase */}
      <section className="glass p-5 sm:p-6">
        <h3 className="text-sm font-bold uppercase tracking-wider">Recent notifications</h3>
        <p className="mt-1 text-xs text-muted">SMS submission and delivery records for your alerts.</p>
        {notifications.length === 0 ? (
          <p className="py-5 text-center text-sm text-muted">No notifications yet.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {notifications.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-theme px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">Trusted contact</p>
                  <p className="truncate text-[11px] text-muted">{new Date(item.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-[10px]">
                  <StatusBadge status={item.status} />
                  <span className="text-faint">delivery: {item.deliveryStatus}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {!geoStatus || geoStatus === 'idle' ? (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/8 p-4 text-xs text-sky-500">
          <AlertTriangle size={17} className="shrink-0" />
          Location has not been requested yet. Press SOS to grant permission — your coordinates are
          only sent to the server when you actually trigger an alert.
        </div>
      ) : null}

      <div className="flex items-center gap-2 rounded-2xl border border-theme bg-[var(--surface)] p-4 text-xs text-muted">
        <ShieldCheck size={16} className="shrink-0 text-emerald-500" />
        This is a student prototype. In a real emergency, call your local emergency services first.
      </div>
    </div>
  )
}
