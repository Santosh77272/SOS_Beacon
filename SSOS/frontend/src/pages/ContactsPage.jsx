import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  LoaderCircle,
  Pencil,
  PhoneCall,
  Plus,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  UserRoundPlus,
  UsersRound,
} from 'lucide-react'
import { toast } from 'react-toastify'
import Modal from '../components/common/Modal'
import ConfirmDialog from '../components/common/ConfirmDialog'
import EmptyState from '../components/common/EmptyState'
import { contactService } from '../services/contactService'

const EMPTY = { name: '', phone: '', relationship: 'Family', consent: true, isPrimary: false }

export default function ContactsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [contacts, setContacts] = useState([])
  const [max, setMax] = useState(5)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(Boolean(location.state?.addForSOS))
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    isPrimary: Boolean(location.state?.addForSOS),
  }))
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = await contactService.list()
      setContacts(data.contacts)
      setMax(data.max)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY, isPrimary: contacts.length === 0 })
    setFormOpen(true)
  }

  const openEdit = (contact) => {
    setEditing(contact)
    setForm({
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      consent: contact.consent,
      isPrimary: contact.isPrimary,
    })
    setFormOpen(true)
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const data = editing
        ? await contactService.update(editing.id, form)
        : await contactService.create(form)
      toast.success(data.message)
      setFormOpen(false)
      await load()
      if (!editing && location.state?.returnToDashboard) {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      const data = await contactService.remove(deleting.id)
      toast.success(data.message)
      setDeleting(null)
      await load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const consentedCount = contacts.filter((c) => c.consent).length
  const primaryCount = contacts.filter((c) => c.isPrimary).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Emergency Contacts</h2>
          <p className="mt-1 text-sm text-muted">
            Save up to {max} contacts. Everyone who consents receives your SOS alert automatically.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate} disabled={contacts.length >= max}>
          <Plus size={17} /> Add contact
        </button>
      </div>

      {location.state?.addForSOS && (
        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/8 p-4 text-sm text-sky-500">
          Add a contact who has agreed to receive emergency texts. After saving, you’ll return to the
          dashboard to send your current GPS location.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass flex items-center gap-3 p-4">
          <UsersRound className="text-sky-500" size={20} />
          <div>
            <p className="text-xl font-black">{contacts.length} / {max}</p>
            <p className="text-xs text-muted">Contacts saved</p>
          </div>
        </div>
        <div className="glass flex items-center gap-3 p-4">
          <ShieldCheck className="text-emerald-500" size={20} />
          <div>
            <p className="text-xl font-black">{consentedCount}</p>
            <p className="text-xs text-muted">Consented for SOS alerts</p>
          </div>
        </div>
        <div className="glass flex items-center gap-3 p-4">
          <Star className="text-amber-500" size={20} />
          <div>
            <p className="text-xl font-black">{primaryCount}</p>
            <p className="text-xs text-muted">Primary contact</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted"><LoaderCircle className="animate-spin" /> Loading contacts…</div>
      ) : contacts.length === 0 ? (
        <div className="glass">
          <EmptyState
            icon={UserRoundPlus}
            title="No emergency contacts yet"
            description="Add a trusted phone number to receive SOS texts with your current GPS location."
            action={<button type="button" className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Add your first contact</button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {contacts.map((contact) => (
            <div key={contact.id} className="glass card-hover flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-500/10 text-sm font-bold text-brand-500">
                    TC
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold">Trusted contact</p>
                  </div>
                </div>
                {contact.isPrimary && (
                  <span className="badge border-amber-500/30 bg-amber-500/10 text-amber-500" title="Primary contact">
                    <Star size={11} /> Primary
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl border border-theme px-3 py-2.5 text-sm">
                <PhoneCall size={15} className="shrink-0 text-muted" />
                <span className="truncate font-medium">{contact.phone}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="badge border-emerald-500/30 bg-emerald-500/10 text-emerald-500">Saved</span>
                <span className={`badge ${contact.consent ? 'border-sky-500/30 bg-sky-500/10 text-sky-500' : 'border-theme text-muted'}`}>
                  {contact.consent ? 'Receives SOS alerts' : 'No consent'}
                </span>
              </div>

              <div className="mt-auto flex gap-2 pt-4">
                <button type="button" className="btn btn-ghost flex-1 !py-2 !text-xs" onClick={() => openEdit(contact)}>
                  <Pencil size={13} /> Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost !py-2 !text-xs text-brand-500"
                  onClick={() => setDeleting(contact)}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / edit modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit emergency contact' : 'Add emergency contact'}
        subtitle="Saved instantly — no verification code or SMS is sent. Phone numbers must include the country code (E.164 format)."
      >
        <form onSubmit={save} className="space-y-4">
          <div>
            <label className="label" htmlFor="phone">Mobile number with country code</label>
            <input id="phone" required className="input" placeholder="+919876543210"
              value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <p className="mt-1 text-[11px] text-faint">Example: +91 for India, +1 for USA/UK.</p>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-theme p-3">
            <input type="checkbox" checked={form.consent}
              onChange={(e) => setForm({ ...form, consent: e.target.checked })}
              className="h-4 w-4 accent-[#ef3b4e]" />
            <span className="text-sm">
              <span className="font-semibold">SMS consent</span>
              <span className="block text-xs text-muted">
                I confirm this person knows they may receive emergency alerts from SOS Beacon. No test or promotional messages will be sent.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-theme p-3">
            <input type="checkbox" checked={form.isPrimary}
              onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
              className="h-4 w-4 accent-[#ef3b4e]" />
            <span className="text-sm">
              <span className="font-semibold">Set as primary contact</span>
              <span className="block text-xs text-muted">Contacted first during an SOS alert.</span>
            </span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={15} />}
              {editing ? 'Save changes' : 'Save Contact'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="Remove emergency contact?"
        message={`${deleting?.phone || 'This number'} will no longer receive SOS alerts. You can add it again later.`}
        confirmLabel="Remove contact"
        danger
        loading={busy}
      />
    </div>
  )
}
