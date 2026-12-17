import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import { ThemeProvider, useTheme } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import { SOSProvider } from './context/SOSContext'
import { PreferencesProvider, usePreferences } from './context/PreferencesContext'
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './components/RouteGuards'
import DashboardLayout from './layouts/DashboardLayout'
import SOSModal from './components/sos/SOSModal'

import DashboardPage from './pages/DashboardPage'
import EmergencyPage from './pages/EmergencyPage'
import ContactsPage from './pages/ContactsPage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'
import AdminPage from './pages/AdminPage'
import AdminAlertsPage from './pages/AdminAlertsPage'
import TrackingSharePage from './pages/TrackingSharePage'
import NotFoundPage from './pages/NotFoundPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'

function ToastHost() {
  const { isDark } = useTheme()
  const { preferences } = usePreferences()
  if (!preferences.soundAlerts) return null
  return (
    <ToastContainer
      position="top-right"
      theme={isDark ? 'dark' : 'light'}
      autoClose={5000}
      newestOnTop
      closeOnClick
      pauseOnHover
      draggable
      limit={4}
    />
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/emergency" element={<EmergencyPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route element={<AdminRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/alerts" element={<AdminAlertsPage />} />
        </Route>
      </Route>

      {/* Public, token-protected live-tracking page for trusted contacts.
          Not part of the authenticated DashboardLayout. */}
      <Route path="/tracking/:alertId" element={<TrackingSharePage />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <PreferencesProvider>
          <AuthProvider>
            <SOSProvider>
              <AppRoutes />
              <SOSModal />
              <ToastHost />
            </SOSProvider>
          </AuthProvider>
        </PreferencesProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
