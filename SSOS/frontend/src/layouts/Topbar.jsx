import { useLocation, useNavigate } from 'react-router-dom'
import { LogIn, LogOut, Menu, Moon, Siren, Sun } from 'lucide-react'
import { toast } from 'react-toastify'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'

const TITLES = {
  '/dashboard': 'Dashboard',
  '/emergency': 'SOS Emergency',
  '/contacts': 'Emergency Contacts',
  '/history': 'SOS History',
  '/settings': 'Settings',
  '/admin': 'Admin Overview',
  '/admin/alerts': 'Manage Alerts',
}

export default function Topbar({ onMenu }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const { user, isAuthenticated, logout } = useAuth()

  const title = TITLES[location.pathname] || 'SOS Beacon'
  const isGuest = !user?.email

  const handleLogout = async () => {
    try {
      await logout()
      toast.success('Signed out.')
      navigate('/login')
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-theme bg-[var(--nav)] backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          className="rounded-xl p-2 text-muted transition hover:bg-brand-500/10 hover:text-brand-500 lg:hidden"
          aria-label="Open menu"
        >
          <Menu size={21} />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold sm:text-lg">{title}</h1>
          <p className="hidden text-xs text-muted sm:block">Emergency response workspace</p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/emergency')}
          className="btn btn-soft hidden !px-3.5 sm:inline-flex"
          title="Open emergency page"
        >
          <Siren size={16} />
          <span className="hidden md:inline">Emergency</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-xl border border-theme p-2 text-muted transition hover:text-brand-500"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Light mode' : 'Dark mode'}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {isGuest ? (
          <button type="button" onClick={() => navigate('/login')} className="btn btn-primary !px-3.5 !py-2">
            <LogIn size={16} />
            <span className="hidden sm:inline">Log in</span>
          </button>
        ) : (
          <button type="button" onClick={handleLogout} className="btn btn-ghost !px-3.5 !py-2" title={user?.email || 'Sign out'}>
            <LogOut size={16} />
            <span className="hidden sm:inline">Log out</span>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => navigate('/emergency')}
        className="btn btn-soft mx-4 mb-3 w-[calc(100%-2rem)] sm:hidden"
      >
        <Siren size={15} /> Open SOS emergency panel
      </button>
    </header>
  )
}
