import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
import { toast } from 'react-toastify'
import AuthLayout from '../layouts/AuthLayout'
import FormError from '../components/common/FormError'
import Spinner from '../components/common/Spinner'
import { authService } from '../services/authService'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const requestResetLink = async (event) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const data = await authService.forgotPassword(email)
      toast.success(data.message)
      setSent(true)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we will send a secure password reset link."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-500 hover:underline">
          <ArrowLeft size={14} /> Back to login
        </Link>
      }
    >
      <FormError error={error} />

      {!sent ? (
        <form onSubmit={requestResetLink} className="space-y-5">
          <div>
            <label className="label" htmlFor="email">Email address</label>
            <div className="relative">
              <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
              <input
                id="email" type="email" required className="input !pl-10"
                placeholder="you@example.com" value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full !py-3">
            {loading ? <Spinner size={18} /> : null}
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      ) : (
        <p className="rounded-xl border border-theme p-4 text-sm text-muted">
          If an account exists for <strong>{email}</strong>, a reset link has been sent.
          Follow the link in your email to choose a new password.
        </p>
      )}
    </AuthLayout>
  )
}
