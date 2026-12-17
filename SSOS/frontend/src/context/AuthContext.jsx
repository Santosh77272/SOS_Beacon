import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authService } from '../services/authService'
import { supabase } from '../services/supabase'
import { connectSocket, disconnectSocket } from '../services/socketService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  const refresh = useCallback(async ({ throwOnError = false } = {}) => {
    try {
      setSessionError('')

      let session = null
      try {
        const { data: sessionData, error: sessionErr } = await supabase.auth.getSession()
        if (sessionErr) throw sessionErr
        session = sessionData.session
      } catch (sessionErr) {
        // If Supabase can't be reached, don't block the app with an error screen.
        // Treat as signed-out so route guards redirect to login/register.
        console.warn('[auth] session check failed:', sessionErr?.message || sessionErr)
        setUser(null)
        return null
      }

      if (!session) {
        setUser(null)
        return null
      }

      try {
        const data = await authService.me()
        setUser(data.user)
        return data.user
      } catch (apiError) {
        // If Supabase auth is valid but the backend API is unreachable, fall back
        // to the Supabase session so the user can still access the app.
        const status = apiError?.status || 0
        const isBackendDown = status >= 500 || status === 0 || apiError?.isNetworkFailure
        const su = session?.user
        if (su && isBackendDown) {
          console.warn('[auth] backend profile unavailable, using session fallback:', apiError.message)
          const meta = su.user_metadata || {}
          const fallbackUser = {
            id: su.id,
            authUserId: su.id,
            name: meta.name || meta.full_name || (su.email ? su.email.split('@')[0] : 'User'),
            email: su.email || '',
            phone: meta.phone || '',
            role: meta.role || 'user',
            isAnonymous: Boolean(su.is_anonymous),
          }
          setUser(fallbackUser)
          return fallbackUser
        }
        // For auth/permission errors, clear local user.
        setUser(null)
        return null
      }
    } catch (error) {
      console.error('[auth] could not load account profile:', error.message)
      setUser(null)
      if (throwOnError) throw error
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      if (!mounted) return
      await refresh()
    })()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) connectSocket(session.access_token)
      else disconnectSocket()
      if (session?.access_token) refresh()
      else {
        setUser(null)
        setSessionError('')
        setLoading(false)
      }
    })
    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [refresh])

  const login = async (payload) => {
    const data = await authService.login(payload)
    await refresh({ throwOnError: true })
    return data
  }

  const register = async (payload) => {
    const data = await authService.register(payload)
    if (data.session) await refresh({ throwOnError: true })
    return data
  }

  const logout = async () => {
    await authService.logout()
    disconnectSocket()
    setUser(null)
    setSessionError('')
  }

  const updateProfile = async (payload) => {
    const data = await authService.updateProfile(payload)
    setUser((current) => ({ ...current, ...data.user }))
    return data
  }

  const value = {
    user,
    loading,
    sessionError,
    refresh,
    login,
    register,
    logout,
    updateProfile,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
