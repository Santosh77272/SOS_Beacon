import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { PageLoader } from './common/Spinner'

function markVisited() {
  try {
    localStorage.setItem('sos_visited', '1')
  } catch {
    // ignore storage issues
  }
}

function hasVisited() {
  try {
    return localStorage.getItem('sos_visited') === '1'
  } catch {
    return false
  }
}

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader label="Loading..." />

  const isRealUser = Boolean(user?.email) && !user?.isAnonymous
  if (isRealUser) return <Outlet />

  // Not signed in (or guest/failed session): send to register on first visit, else login.
  const target = hasVisited() ? '/login' : '/register'
  return <Navigate to={target} replace state={{ from: location.pathname !== '/' ? location.pathname : '/dashboard' }} />
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader label="Loading..." />

  const isRealUser = Boolean(user?.email) && !user?.isAnonymous
  if (isRealUser) return <Navigate to={location.state?.from || '/dashboard'} replace />

  // First visit should see the register page.
  if (!hasVisited() && location.pathname === '/login') {
    return <Navigate to="/register" replace state={location.state} />
  }
  markVisited()

  return <Outlet />
}

export function AdminRoute() {
  const { user, isAdmin, loading } = useAuth()
  if (loading) return <PageLoader label="Checking permissions..." />
  const isRealUser = Boolean(user?.email) && !user?.isAnonymous
  if (!isRealUser) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
