import { useEffect, useState } from 'react'
import {
  CalendarDays,
  KeyRound,
  LoaderCircle,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '../context/AuthContext'
import { authService } from '../services/authService'
import { profileService } from '../services/dataService'

const EMPTY_PROFILE = {
  address: '', city: '', state: '', country: '', postalCode: '',
  bloodGroup: '', medicalNotes: '',
}

export default function ProfilePage() {
  const { user, refresh } = useAuth()
  const [form, setForm] = useState({ name: '', phone: '', ...EMPTY_PROFILE })
  const [saving, setSaving] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' })
  const [changing, setChanging] = useState(false)

  // Profile data comes from Supabase via the authenticated /users/profile API.
  useEffect(() => {
    let active = true
    profileService
      .get()
      .then((data) => {
        if (!active) return
        setForm({
          name: data.user?.name || '',
          phone: data.user?.phone || '',
          ...EMPTY_PROFILE,
          ...(data.profile || {}),
        })
      })
      .catch((err) => toast.error(err.message))
    return () => { active = false }
  }, [])

  const saveProfile = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const data = await profileService.update(form)
      toast.success(data.message)
      await refresh()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setChanging(true)
    try {
      const data = await authService.changePassword(passwordForm)
      toast.success(data.message)
      setPasswordForm({ currentPassword: '', newPassword: '' })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setChanging(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">My Profile</h2>
        <p className="mt-1 text-sm text-muted">Manage your personal details and account security.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        {/* Identity card */}
        <div className="glass card-hover overflow-hidden">
          <div className="h-24 bg-gradient-to-br from-brand-500 to-brand-700" />
          <div className="px-6 pb-6">
            <div className="-mt-10 grid h-20 w-20 place-items-center rounded-2xl border-4 border-[var(--surface-solid)] bg-gradient-to-br from-sky-500 to-indigo-600 text-2xl font-black text-white shadow-xl">
              {user?.name?.slice(0, 2).toUpperCase()}
            </div>
            <h3 className="mt-4 text-xl font-black">{user?.name}</h3>
            <p className="text-sm text-muted">{user?.role === 'admin' ? 'Administrator' : 'SOS Beacon Member'}</p>

            <div className="mt-6 space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Mail size={16} className="text-brand-500" /> <span className="truncate">{user?.email || 'Private guest session'}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone size={16} className="text-brand-500" /> <span>{user?.phone || 'No mobile number'}</span>
              </div>
              <div className="flex items-center gap-3">
                <CalendarDays size={16} className="text-brand-500" />
                <span>Joined {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Edit profile */}
          <section className="glass p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-brand-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Personal details</h3>
            </div>
            <form onSubmit={saveProfile} className="mt-5 space-y-4">
              <div>
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" className="input" required minLength={2} value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="phone">Mobile number (E.164)</label>
                <input id="phone" className="input" placeholder="+919876543210" value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="city">City</label>
                  <input id="city" className="input" value={form.city || ''}
                    onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="state">State</label>
                  <input id="state" className="input" value={form.state || ''}
                    onChange={(e) => setForm({ ...form, state: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="country">Country</label>
                  <input id="country" className="input" value={form.country || ''}
                    onChange={(e) => setForm({ ...form, country: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="postalCode">Postal code</label>
                  <input id="postalCode" className="input" value={form.postalCode || ''}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="address">Address</label>
                <input id="address" className="input" value={form.address || ''}
                  onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="bloodGroup">Blood group</label>
                <input id="bloodGroup" className="input" placeholder="e.g. O+" value={form.bloodGroup || ''}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="medicalNotes">Medical notes (optional)</label>
                <textarea id="medicalNotes" className="input min-h-20" value={form.medicalNotes || ''}
                  onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })} />
              </div>
              <p className="text-[11px] text-faint">Saved to Supabase via /api/users/profile. Only you can read this data.</p>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? <LoaderCircle size={16} className="animate-spin" /> : null}
                Save changes
              </button>
            </form>
          </section>

          {/* Change password */}
          {user?.email && (
            <section className="glass p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <KeyRound size={18} className="text-brand-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Change password</h3>
              </div>
              <form onSubmit={changePassword} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="current">Current password</label>
                  <input id="current" type="password" className="input" required value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="new">New password</label>
                  <input id="new" type="password" className="input" required minLength={8} value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} />
                  <p className="mt-1 text-[11px] text-faint">Minimum 8 characters with at least one letter and one number.</p>
                </div>
                <button type="submit" disabled={changing} className="btn btn-ghost">
                  {changing ? <LoaderCircle size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  Update password
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

    </div>
  )
}
