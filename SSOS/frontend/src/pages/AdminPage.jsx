import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  LayoutGrid,
  MapPin,
  Search,
  Send,
  Siren,
  UsersRound,
  XCircle,
} from 'lucide-react'
import { toast } from 'react-toastify'
import MapEmbed from '../components/common/MapEmbed'
import StatusBadge from '../components/common/StatusBadge'
import { adminService } from '../services/adminService'

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="glass card-hover flex items-center gap-4 p-5">
      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 ${color}`}><Icon size={20} /></div>
      <div>
        <p className="text-2xl font-black">{value ?? '—'}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      setData(await adminService.dashboard())
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const stats = data?.stats
  const alerts = data?.recentAlerts || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Admin Overview</h2>
            <span className="badge border-violet-500/30 bg-violet-500/10 text-violet-500">Admin only</span>
          </div>
          <p className="mt-1 text-sm text-muted">Platform-wide safety activity and SMS health.</p>
        </div>
        <Link to="/admin/alerts" className="btn btn-primary">
          Manage alerts <ArrowUpRight size={16} />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={UsersRound} label="Total registered users" value={stats?.totalUsers} color="text-sky-500" />
        <StatCard icon={Siren} label="Total emergency alerts" value={stats?.totalAlerts} color="text-brand-500" />
        <StatCard icon={Activity} label="Active emergencies" value={stats?.activeEmergencies} color="text-amber-500" />
        <StatCard icon={Send} label="Successful SMS submissions" value={stats?.submittedSms} color="text-emerald-500" />
        <StatCard icon={CheckCircle2} label="Confirmed delivered" value={stats?.deliveredSms} color="text-emerald-500" />
        <StatCard icon={XCircle} label="Failed SMS notifications" value={stats?.failedSms} color="text-brand-500" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="glass overflow-hidden">
          <div className="flex items-center justify-between border-b border-theme p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <LayoutGrid size={18} className="text-brand-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Recent emergency alerts</h3>
            </div>
            <Link to="/admin/alerts" className="text-xs font-semibold text-brand-500 hover:underline">View all →</Link>
          </div>
          {loading ? (
            <p className="px-6 py-10 text-center text-sm text-muted">Loading…</p>
          ) : alerts.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted">No alerts recorded yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {alerts.map((alert) => (
                <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-500"><Siren size={16} /></div>
                    <div>
                      <p className="text-sm font-semibold">{alert.user?.name || 'Unknown user'}</p>
                      <p className="text-xs text-muted">{new Date(alert.createdAt).toLocaleString()} · {alert.trigger}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden font-mono text-xs text-faint sm:inline">{alert.id.slice(-8)}</span>
                    <StatusBadge status={alert.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass overflow-hidden">
          <div className="flex items-center gap-2 border-b border-theme p-5 sm:p-6">
            <MapPin size={18} className="text-brand-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Latest alert location</h3>
          </div>
          {alerts[0] ? (
            <div className="p-5 sm:p-6">
              <MapEmbed latitude={alerts[0].latitude} longitude={alerts[0].longitude} className="h-64" />
              <p className="mt-3 text-xs text-muted">
                <span className="font-semibold text-[var(--text)]">{alerts[0].user?.name}</span> ·{' '}
                {alerts[0].latitude.toFixed(5)}, {alerts[0].longitude.toFixed(5)}
              </p>
            </div>
          ) : (
            <p className="px-6 py-16 text-center text-sm text-muted">No location data available.</p>
          )}
        </section>
      </div>

      <section className="glass p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-brand-500" />
          <h3 className="text-sm font-bold uppercase tracking-wider">Alerts over time</h3>
        </div>
        {data?.chart?.length ? (
          <div className="mt-6 flex h-40 items-end gap-2">
            {data.chart.slice(-14).map((point) => {
              const max = Math.max(...data.chart.map((p) => p.count), 1)
              return (
                <div key={point.date} className="group flex flex-1 flex-col items-center gap-2" title={`${point.date}: ${point.count}`}>
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-brand-700 to-brand-400 transition group-hover:from-brand-600"
                    style={{ height: `${Math.max((point.count / max) * 100, 6)}%` }}
                  />
                  <span className="text-[9px] text-faint">{point.date.slice(5)}</span>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted">No activity data yet.</p>
        )}
      </section>

      <div className="flex items-center gap-2 rounded-2xl border border-theme bg-[var(--surface)] p-4 text-xs text-muted">
        <Search size={16} className="text-brand-500" />
        User management and searchable alert records are available in the Manage Alerts section.
        Private fields such as password hashes and verification codes are never exposed here.
      </div>
    </div>
  )
}
