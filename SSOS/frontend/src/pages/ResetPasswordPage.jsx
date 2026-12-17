import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { toast } from 'react-toastify'
import AuthLayout from '../layouts/AuthLayout'
import FormError from '../components/common/FormError'
import Spinner from '../components/common/Spinner'
import { authService } from '../services/authService'
import { supabase } from '../services/supabase'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [hasSession, setHasSession] = useState(false)
  const [checking, setChecking] = useState(true)
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(new Error(sessionError.message))
      setHasSession(Boolean(data.session))
      setChecking(false)
    })
    return () => {
      active = false
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const data = await authService.resetPassword(password)
      await authService.logout()
      toast.success(data.message)
      navigate('/login', { replace: true })
    } catch (resetError) {
      setError(resetError)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your SOS Beacon account."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-500 hover:underline">
          <ArrowLeft size={14} /> Back to login
        </Link>
      }
    >
      {checking ? (
        <div className="flex justify-center py-4"><Spinner size={20} /></div>
      ) : hasSession ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormError error={error} />
          <div>
            <label className="label" htmlFor="password">New password</label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="input"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full !py-3">
            {loading ? <Spinner size={18} /> : 'Update password'}
          </button>
        </form>
      ) : (
        <div className="space-y-3">
          <FormError error={error || new Error('This password reset link is invalid or has expired.')} />
          <Link to="/forgot-password" className="btn btn-primary block w-full text-center">
            Request another reset link
          </Link>
        </div>
      )}
    </AuthLayout>
  )
}
