import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, FileClock, MapPin, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { toast } from 'react-toastify'
import Modal from '../components/common/Modal'
import EmptyState from '../components/common/EmptyState'
import StatusBadge from '../components/common/StatusBadge'
import LiveMap from '../components/common/LiveMap'
import { sosService } from '../services/sosService'
import { dataService } from '../services/dataService'

export default function HistoryPage() {
  const [alerts, setAlerts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [locations, setLocations] = useState([])

  const loadLocations = useCallback(async () => {
    try {
      const data = await dataService.locations({ limit: 12 })
      setLocations(data.locations)
    } catch (err) {
      toast.error(err.message)
    }
  }, [])

  const load = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const data = await sosService.history({ page, limit: 10 })
      setAlerts(data.alerts)
      setPagination({ page: data.page, pages: data.pages, total: data.total })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(1)
    loadLocations()
  }, [load, loadLocations])

  const openAlert = async (id) => {
    try {
      const data = await sosService.getAlert(id)
      setSelected(data)
    } catch (err) {
      toast.error(err.message)
    }
  }

  const filtered = alerts.filter((alert) => {
    if (!search.trim()) return true
    const term = search.toLowerCase()
    return (
      alert.id.toLowerCase().includes(term) ||
      `${alert.latitude},${alert.longitude}`.includes(term) ||
      alert.status.includes(term) ||
      alert.trigger.includes(term)
    )
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">SOS History</h2>
          <p className="mt-1 text-sm text-muted">A private record of alerts you have sent.</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => load(pagination.page)}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="glass overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-theme p-4 sm:p-5">
          <div className="relative w-full max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              className="input !py-2 !pl-9 !text-sm" placeholder="Search alerts…"
              value={search} onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <p className="text-xs text-muted">{pagination.total} total alert{pagination.total === 1 ? '' : 's'}</p>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-muted">Loading history…</p>
        ) : filtered.length === 0 ? (
          <EmptyState icon={FileClock} title="No alerts found" description="Your SOS history will appear here after you send an alert." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-theme text-[10px] uppercase tracking-wider text-faint">
                <tr>
                  <th className="px-5 py-3 font-bold">Alert ID</th>
                  <th className="px-5 py-3 font-bold">Date & time</th>
                  <th className="px-5 py-3 font-bold">Coordinates</th>
                  <th className="px-5 py-3 font-bold">SMS status</th>
                  <th className="px-5 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 font-bold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((alert) => (
                  <tr key={alert.id} className="transition hover:bg-white/[0.03]">
                    <td className="px-5 py-4 font-mono text-xs">{alert.id.slice(-10)}</td>
                    <td className="px-5 py-4 text-xs text-muted">{new Date(alert.createdAt).toLocaleString()}</td>
                    <td className="px-5 py-4">
                      <a href={alert.mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-brand-500 hover:underline">
                        <MapPin size={12} /> {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                      </a>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <span className="text-emerald-500">{alert.summary?.submitted || 0} submitted</span>
                      <span className="text-faint"> · </span>
                      <span className={alert.summary?.failed ? 'text-brand-500' : 'text-faint'}>{alert.summary?.failed || 0} failed</span>
                      <span className="text-faint"> · </span>
                      <span className="text-sky-500">{alert.summary?.delivered || 0} delivered</span>
                    </td>
                    <td className="px-5 py-4"><StatusBadge status={alert.status} /></td>
                    <td className="px-5 py-4">
                      <button type="button" className="text-xs font-semibold text-brand-500 hover:underline" onClick={() => openAlert(alert.id)}>
                        View →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-theme px-5 py-3 text-xs">
            <span className="text-muted">Page {pagination.page} of {pagination.pages}</span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost !px-3 !py-1.5 !text-xs" disabled={pagination.page <= 1} onClick={() => load(pagination.page - 1)}>Previous</button>
              <button type="button" className="btn btn-ghost !px-3 !py-1.5 !text-xs" disabled={pagination.page >= pagination.pages} onClick={() => load(pagination.page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmed GPS locations stored in Supabase sos_locations */}
      <section className="glass p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider">GPS location history</h3>
            <p className="mt-1 text-xs text-muted">Coordinates saved with your confirmed SOS alerts.</p>
          </div>
          <button type="button" className="btn btn-ghost !px-3 !py-2 !text-xs" onClick={loadLocations}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        {locations.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No saved locations yet.</p>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {locations.map((item) => (
              <a
                key={item.id}
                href={item.mapLink || `https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-theme p-3 transition hover:border-brand-500/40"
              >
                <p className="font-mono text-xs text-brand-500">
                  {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  ± {item.accuracy == null ? '?' : Math.round(item.accuracy)} m · {item.source}
                </p>
                <p className="text-[11px] text-faint">{new Date(item.capturedAt).toLocaleString()}</p>
              </a>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Alert details"
        subtitle={selected ? `Alert ${selected.alert.id.slice(-12)}` : undefined}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Trigger', selected.alert.trigger],
                ['Status', selected.alert.status],
                ['Submitted', selected.alert.summary?.submitted || 0],
                ['Delivered', selected.alert.summary?.delivered || 0],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">{label}</p>
                  <p className="mt-1 truncate text-sm font-bold capitalize">{value}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted">
              <span>Created: {new Date(selected.alert.createdAt).toLocaleString()}</span>
              {selected.alert.cancelledAt && (
                <span className="text-brand-500">Cancelled: {new Date(selected.alert.cancelledAt).toLocaleString()}</span>
              )}
            </div>
            <LiveMap latitude={selected.alert.latitude} longitude={selected.alert.longitude} live={false} className="h-56" />
            <a href={selected.alert.mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline">
              <ExternalLink size={13} /> Open in Google Maps
            </a>

            <div>
              <p className="label">SMS notifications per contact</p>
              <div className="space-y-2">
                {selected.smsLogs.length === 0 && <p className="text-sm text-muted">No SMS records.</p>}
                {selected.smsLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-theme px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{log.recipientName || 'Contact'} <span className="font-normal text-muted">· {log.recipient}</span></p>
                      <p className="truncate font-mono text-[10px] text-faint">{log.twilioMessageSid || 'No provider SID'} · {log.type}</p>
                      {log.errorMessage && <p className="text-xs text-brand-500">{log.errorMessage}</p>}
                    </div>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
              </div>
            </div>

            {selected.alert.locationUpdates?.length > 0 && (
              <div>
                <p className="label">Live location updates ({selected.alert.locationUpdates.length})</p>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-theme p-3 text-xs font-mono text-muted">
                  {selected.alert.locationUpdates.slice().reverse().map((point, index) => (
                    <p key={index}>{new Date(point.recordedAt).toLocaleTimeString()} — {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p>
                  ))}
                </div>
              </div>
            )}

            {selected.alert.status === 'cancelled' && (
              <div className="flex items-center gap-2 rounded-xl border border-brand-500/25 bg-brand-500/8 p-3 text-xs text-brand-500">
                <ShieldAlert size={15} /> This alert was cancelled after activation.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
