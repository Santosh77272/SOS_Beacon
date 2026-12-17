const STYLES = {
  active: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30',
  delivered: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30',
  sent: 'bg-sky-500/12 text-sky-500 border-sky-500/30',
  queued: 'bg-amber-500/12 text-amber-500 border-amber-500/30',
  verified: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30',
  enabled: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30',
  cancelled: 'bg-slate-500/12 text-slate-400 border-slate-500/30',
  resolved: 'bg-indigo-500/12 text-indigo-400 border-indigo-500/30',
  failed: 'bg-brand-500/12 text-brand-500 border-brand-500/30',
  undelivered: 'bg-brand-500/12 text-brand-500 border-brand-500/30',
  pending: 'bg-amber-500/12 text-amber-500 border-amber-500/30',
  unverified: 'bg-amber-500/12 text-amber-500 border-amber-500/30',
  paused: 'bg-slate-500/12 text-slate-400 border-slate-500/30',
  user: 'bg-sky-500/12 text-sky-500 border-sky-500/30',
  admin: 'bg-violet-500/12 text-violet-500 border-violet-500/30',
}

export default function StatusBadge({ status, label, dot = true }) {
  const key = String(status || '').toLowerCase()
  const style = STYLES[key] || 'bg-slate-500/10 text-muted border-theme'
  return (
    <span className={`badge ${style}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {label || key || 'unknown'}
    </span>
  )
}
