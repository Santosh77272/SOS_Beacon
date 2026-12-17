import { NavLink } from 'react-router-dom'
import {
  Activity,
  History,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Siren,
  UsersRound,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/emergency', label: 'SOS Emergency', icon: Siren, highlight: true },
  { to: '/contacts', label: 'Emergency Contacts', icon: UsersRound },
  { to: '/history', label: 'SOS History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function SidebarContent({ onNavigate, compact = false }) {
  const { isAdmin } = useAuth()

  return (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 ${compact ? 'px-5 py-5' : 'px-6 py-6'}`}>
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-500/30">
          <Siren size={21} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-extrabold tracking-tight">SOS Beacon</p>
          <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
            Safety Platform
          </p>
        </div>
      </div>

      <nav className="mt-2 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {NAV.map(({ to, label, icon: Icon, highlight }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-500/12 text-brand-500 shadow-[inset_2px_0_0_0] shadow-brand-500'
                  : 'text-muted hover:bg-white/5 hover:text-[var(--text)]'
              } ${highlight ? 'mt-1' : ''}`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span className="truncate">{label}</span>
            {highlight && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-500 shadow-[0_0_8px_2px_rgba(239,59,78,0.7)]" />
            )}
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <div className="divider my-4" />
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-faint">
              Administration
            </p>
            <NavLink
              to="/admin"
              end
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-violet-500/12 text-violet-500 shadow-[inset_2px_0_0_0] shadow-violet-500'
                    : 'text-muted hover:bg-white/5 hover:text-[var(--text)]'
                }`
              }
            >
              <ShieldCheck size={18} />
              <span>Admin Overview</span>
            </NavLink>
            <NavLink
              to="/admin/alerts"
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-violet-500/12 text-violet-500 shadow-[inset_2px_0_0_0] shadow-violet-500'
                    : 'text-muted hover:bg-white/5 hover:text-[var(--text)]'
                }`
              }
            >
              <Activity size={18} />
              <span>Manage Alerts</span>
            </NavLink>
          </>
        )}
      </nav>

      <div className="border-t border-theme px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-bold text-white">
            SB
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">SOS Beacon</p>
            <p className="truncate text-xs text-muted">Private session</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Sidebar({ mobileOpen, onClose }) {
  return (
    <>
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] border-r border-theme bg-[var(--nav)] backdrop-blur-xl lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-50 lg:hidden ${mobileOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
      >
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className={`absolute inset-0 bg-ink-950/70 backdrop-blur-sm transition-opacity ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside
          className={`glass-solid absolute inset-y-0 left-0 w-[270px] rounded-none shadow-2xl transition-transform duration-300 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="absolute right-3 top-4 z-10 rounded-lg p-2 text-muted hover:bg-brand-500/10 hover:text-brand-500"
          >
            <X size={18} />
          </button>
          <SidebarContent onNavigate={onClose} compact />
        </aside>
      </div>
    </>
  )
}
