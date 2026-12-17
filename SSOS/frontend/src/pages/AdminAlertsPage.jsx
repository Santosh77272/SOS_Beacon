import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, MapPin, RefreshCw, Search, ShieldAlert, Siren, UsersRound } from 'lucide-react'
import { toast } from 'react-toastify'
import Modal from '../components/common/Modal'
import StatusBadge from '../components/common/StatusBadge'
import MapEmbed from '../components/common/MapEmbed'
import { adminService } from '../services/adminService'

export default function AdminAlertsPage() {
  const [tab, setTab] = useState('alerts')
  const [alerts, setAlerts] = useState([])
  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)

  const load = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      if (tab === 'alerts') {
        const data = await adminService.alerts({ page, limit: 12, search, status })
        setAlerts(data.alerts)
        setPagination({ page: data.page, pages: data.pages, total: data.total })
      } else {
        const data = await adminService.users({ page, limit: 12, search })
        setUsers(data.users)
        setPagination({ page: data.page, pages: data.pages, total: data.total })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [tab, search, status])

  useEffect(() => {
    load(1)
  }, [load])

  const openAlert = async (id) => {
    try {
      const data = await adminService.alert(id)
      setSelected(data)
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Manage Alerts</h2>
          <p className="mt-1 text-sm text-muted">Search emergency records and registered users.</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => load(pagination.page)}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="glass overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-theme p-4 sm:p-5">
          <div className="flex rounded-xl border border-theme p-1">
            {[
              ['alerts', 'Alerts', Siren],
              ['users', 'Users', UsersRound],
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => { setTab(key); setSearch(''); setStatus('') }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === key ? 'bg-brand-500/15 text-brand-500' : 'text-muted hover:text-[var(--text)]'
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              className="input !py-2 !pl-9 !text-sm"
              placeholder={tab === 'alerts' ? 'Search user, email or map link…' : 'Search name, email or phone…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {tab === 'alerts' && (
            <select className="input !w-auto !py-2 !text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {['active', 'pending', 'cancelled', 'resolved'].map((option) => (
                <option key={option} value={option} className="bg-[var(--surface-solid)]">{option}</option>
              ))}
            </select>
          )}
          <span className="text-xs text-muted">{pagination.total} result{pagination.total === 1 ? '' : 's'}</span>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-muted">Loading…</p>
        ) : tab === 'alerts' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-theme text-[10px] uppercase tracking-wider text-faint">
                <tr>
                  <th className="px-5 py-3 font-bold">User</th>
                  <th className="px-5 py-3 font-bold">Alert ID</th>
                  <th className="px-5 py-3 font-bold">Date</th>
                  <th className="px-5 py-3 font-bold">Location</th>
                  <th className="px-5 py-3 font-bold">SMS</th>
                  <th className="px-5 py-3 font-bold">Status</th>
                  <th className="px-5 py-3 font-bold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {alerts.map((alert) => (
                  <tr key={alert.id} className="transition hover:bg-white/[0.03]">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{alert.user?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted">{alert.user?.email || '—'}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs">{alert.id.slice(-10)}</td>
                    <td className="px-5 py-4 text-xs text-muted">{new Date(alert.createdAt).toLocaleString()}</td>
                    <td className="px-5 py-4">
                      <a href={alert.mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-brand-500 hover:underline">
                        <MapPin size={12} /> {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
                      </a>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      <span className="text-emerald-500">{alert.summary?.submitted || 0}</span> / <span className="text-brand-500">{alert.summary?.failed || 0}</span>{' '}
                      <span className="text-faint">fail</span>
                    </td>
                    <td className="px-5 py-4"><StatusBadge status={alert.status} /></td>
                    <td className="px-5 py-4">
                      <button type="button" className="text-xs font-semibold text-brand-500 hover:underline" onClick={() => openAlert(alert.id)}>Details →</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {alerts.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted">No alerts match your filters.</p>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-theme text-[10px] uppercase tracking-wider text-faint">
                <tr>
                  <th className="px-5 py-3 font-bold">Name</th>
                  <th className="px-5 py-3 font-bold">Email</th>
                  <th className="px-5 py-3 font-bold">Phone</th>
                  <th className="px-5 py-3 font-bold">Role</th>
                  <th className="px-5 py-3 font-bold">Contacts</th>
                  <th className="px-5 py-3 font-bold">Alerts</th>
                  <th className="px-5 py-3 font-bold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {users.map((user) => (
                  <tr key={user.id} className="transition hover:bg-white/[0.03]">
                    <td className="px-5 py-4 font-semibold">{user.name}</td>
                    <td className="px-5 py-4 text-xs text-muted">{user.email}</td>
                    <td className="px-5 py-4 font-mono text-xs">{user.phone || '—'}</td>
                    <td className="px-5 py-4"><StatusBadge status={user.role} /></td>
                    <td className="px-5 py-4">{user.contactCount}</td>
                    <td className="px-5 py-4">{user.alertCount}</td>
                    <td className="px-5 py-4 text-xs text-muted">{new Date(user.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted">No users match your search.</p>}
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

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Emergency alert details"
        subtitle={selected ? `${selected.alert.user?.name || 'Unknown user'} · ${new Date(selected.alert.createdAt).toLocaleString()}` : undefined}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Status', selected.alert.status],
                ['Trigger', selected.alert.trigger],
                ['Submitted', selected.alert.summary?.submitted || 0],
                ['Delivered', selected.alert.summary?.delivered || 0],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-theme p-3">
                  <p className="text-[10px] uppercase tracking-wider text-faint">{label}</p>
                  <p className="mt-1 text-sm font-bold capitalize">{value}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-muted">
              <span>User: <strong className="text-[var(--text)]">{selected.alert.user?.name}</strong> ({selected.alert.user?.email})</span>
              {selected.alert.cancelledAt && <span className="text-brand-500">Cancelled: {new Date(selected.alert.cancelledAt).toLocaleString()}</span>}
            </div>
            <MapEmbed latitude={selected.alert.latitude} longitude={selected.alert.longitude} className="h-56" />
            <a href={selected.alert.mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:underline">
              <ExternalLink size={13} /> Open location in Google Maps
            </a>
            <div>
              <p className="label">SMS logs</p>
              <div className="space-y-2">
                {selected.smsLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-theme px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{log.recipientName || 'Contact'} <span className="font-normal text-muted">· {log.recipient}</span></p>
                      <p className="truncate font-mono text-[10px] text-faint">{log.twilioMessageSid || 'No SID'} · {log.type}</p>
                      {log.errorMessage && <p className="text-xs text-brand-500">{log.errorMessage}</p>}
                    </div>
                    <StatusBadge status={log.status} />
                  </div>
                ))}
              </div>
            </div>
            {selected.alert.status === 'cancelled' && (
              <div className="flex items-center gap-2 rounded-xl border border-brand-500/25 bg-brand-500/8 p-3 text-xs text-brand-500">
                <ShieldAlert size={15} /> This alert was cancelled after it was sent.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
