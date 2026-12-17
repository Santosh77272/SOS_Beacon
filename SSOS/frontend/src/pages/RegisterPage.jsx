import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react'
import { toast } from 'react-toastify'
import AuthLayout from '../layouts/AuthLayout'
import FormError from '../components/common/FormError'
import Spinner from '../components/common/Spinner'
import { useAuth } from '../context/AuthContext'

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const data = await register({
        ...form,
        phone: form.phone.trim() ? form.phone.trim() : undefined,
      })
      if (data.confirmationRequired) {
        toast.success('Account created. Check your email to confirm it, then log in.')
        navigate('/login', { replace: true })
        return
      }
      toast.success('Account created! Add your emergency contacts next.')
      navigate('/contacts', { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up your safety profile in under two minutes. It's free."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-500 hover:underline">
            Log in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError error={error} />

        <div>
          <label className="label" htmlFor="name">Full name</label>
          <div className="relative">
            <UserRound size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="name" required minLength={2} maxLength={80} className="input !pl-10"
              placeholder="Your full name" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="email">Email address</label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="email" type="email" required autoComplete="email" className="input !pl-10"
              placeholder="you@example.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="phone">
            Mobile number <span className="font-normal text-faint">(optional, E.164 format)</span>
          </label>
          <div className="relative">
            <Phone size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="phone" type="tel" className="input !pl-10"
              placeholder="+919876543210" value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <LockKeyhole size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="password" type={showPassword ? 'text' : 'password'} required minLength={8}
              autoComplete="new-password" className="input !pl-10 !pr-11"
              placeholder="At least 8 characters with a number" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-brand-500"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-theme p-3 text-xs text-muted">
          <span className="mt-0.5 text-brand-500">●</span>
          By registering you agree to use this student prototype responsibly and understand it is not
          a replacement for official emergency services.
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary w-full !py-3">
          {loading ? <Spinner size={18} /> : null}
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}
