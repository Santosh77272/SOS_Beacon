import api from './api'
import { supabase } from './supabase'

let guestSessionPromise

function friendlyAuthError(error, fallback = 'Authentication failed. Please try again.') {
  const msg = (error?.message || '').trim()
  if (!msg) return new Error(fallback)
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(msg)) {
    return new Error('Cannot reach Supabase. Check your internet connection and the VITE_SUPABASE_URL setting.')
  }
  return new Error(msg)
}

export async function ensureGuestSession() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw friendlyAuthError(sessionError, 'Could not check your session.')
  if (sessionData.session) return sessionData.session

  if (!guestSessionPromise) {
    guestSessionPromise = supabase.auth
      .signInAnonymously({ options: { data: { name: 'Guest' } } })
      .then(({ data, error }) => {
        if (error) throw friendlyAuthError(error, 'Could not create a guest session.')
        if (!data.session) throw new Error('Could not create a private guest session.')
        return data.session
      })
      .finally(() => {
        guestSessionPromise = null
      })
  }

  return guestSessionPromise
}

export const authService = {
  async register(payload) {
    const { data, error } = await supabase.auth.signUp({
      email: String(payload.email).trim().toLowerCase(),
      password: payload.password,
      options: {
        data: { name: payload.name.trim(), phone: payload.phone || '' },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    if (error) throw friendlyAuthError(error, 'Could not create your account.')
    return { confirmationRequired: !data.session, session: data.session }
  },

  async login(payload) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(payload.email).trim().toLowerCase(),
      password: payload.password,
    })
    if (error) throw friendlyAuthError(error, 'Could not log in.')
    return data
  },

  async logout() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw friendlyAuthError(error, 'Could not log out.')
  },

  async me() {
    const { data } = await api.get('/auth/me')
    return data
  },

  async updateProfile(payload) {
    const { data } = await api.put('/auth/profile', payload)
    return data
  },

  async changePassword(payload) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
    if (sessionError) throw friendlyAuthError(sessionError, 'Could not verify your session.')
    const email = sessionData.session?.user.email
    if (!email) throw new Error('Your session has expired. Please log in again.')

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: payload.currentPassword,
    })
    if (verifyError) throw new Error('Your current password is incorrect.')

    const { error } = await supabase.auth.updateUser({ password: payload.newPassword })
    if (error) throw friendlyAuthError(error, 'Could not change password.')
    return { ok: true, message: 'Password changed successfully.' }
  },

  async forgotPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(String(email).trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw friendlyAuthError(error, 'Could not send reset link.')
    return { ok: true, message: 'If an account exists for that email, a reset link has been sent.' }
  },

  async resetPassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw friendlyAuthError(error, 'Could not reset password.')
    return { ok: true, message: 'Password reset. You can now log in.' }
  },
}
