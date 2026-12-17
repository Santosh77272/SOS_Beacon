import { Link, useNavigate } from 'react-router-dom'
import {
  BellRing,
  Info,
  MapPin,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Vibrate,
} from 'lucide-react'
import { toast } from 'react-toastify'
import { useTheme } from '../context/ThemeContext'
import { useSOS } from '../context/SOSContext'
import { usePreferences } from '../context/PreferencesContext'

function Toggle({ checked, onChange, label, description, icon: Icon, disabled = false }) {
  return (
    <label className={`flex cursor-pointer items-center gap-4 rounded-2xl border border-theme p-4 ${disabled ? 'opacity-50' : ''}`}>
      {Icon && <Icon size={19} className="shrink-0 text-brand-500" />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-[#ef3b4e]"
      />
    </label>
  )
}

export default function SettingsPage() {
  const { isDark, setTheme } = useTheme()
  const { supported: geoSupported, status: geoStatus, requestLocation } = useSOS()
  const { preferences, setPreference } = usePreferences()
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Settings</h2>
        <p className="mt-1 text-sm text-muted">Tune SOS Beacon to your device and preferences.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-brand-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Appearance</h3>
          </div>
          <div className="mt-5 space-y-3">
            <Toggle
              icon={Moon}
              label="Dark mode"
              description="Use the dark emergency operations theme."
              checked={isDark}
              onChange={(value) => setTheme(value ? 'dark' : 'light')}
            />
            <div className="flex items-center gap-3 rounded-2xl border border-theme p-4 text-sm text-muted">
              {isDark ? <Moon size={18} className="text-brand-500" /> : <Sun size={18} className="text-amber-500" />}
              Current theme: <strong className="text-[var(--text)]">{isDark ? 'Dark' : 'Light'}</strong>
            </div>
          </div>
        </section>

        <section className="glass p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <MapPin size={18} className="text-brand-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Location & motion</h3>
          </div>
          <div className="mt-5 space-y-3">
            <Toggle
              icon={MapPin}
              label="High-accuracy GPS"
              description="Requests precise device positioning when capturing an SOS location."
              checked={preferences.highAccuracy}
              onChange={(value) => {
                setPreference('highAccuracy', value)
                toast.info('Accuracy preference saved. It will be used for the next GPS request.')
              }}
            />
            <Toggle
              icon={Vibrate}
              label="Shake detection"
              description="Fine-tune and enable motion triggers on the emergency page."
              checked={preferences.shakeEnabled}
              onChange={() => navigate('/emergency')}
            />
            <div className="rounded-2xl border border-theme p-4">
              <p className="text-sm font-semibold">GPS permission status</p>
              <p className="mt-1 text-xs text-muted">
                {!geoSupported
                  ? 'Geolocation is not supported by this browser.'
                  : geoStatus === 'ready'
                    ? 'Location access granted and coordinates captured.'
                    : geoStatus === 'error'
                      ? 'Permission denied or location unavailable.'
                      : 'Not requested yet.'}
              </p>
              {geoSupported && geoStatus !== 'ready' && (
                <button type="button" className="btn btn-soft mt-3 !py-2 !text-xs" onClick={() => requestLocation().catch(() => {})}>
                  Request location permission
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="glass p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <BellRing size={18} className="text-brand-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Notifications</h3>
          </div>
          <div className="mt-5 space-y-3">
            <Toggle
              icon={BellRing}
              label="In-app alert status"
              description="Show toast notifications for SOS and SMS status changes."
              checked={preferences.soundAlerts}
              onChange={(value) => setPreference('soundAlerts', value)}
            />
            <p className="rounded-2xl border border-theme p-4 text-xs text-muted">
              SMS delivery is tracked by Twilio status callbacks on the server. Your browser does not
              need to stay open for the provider to update delivery status.
            </p>
          </div>
        </section>

        <section className="glass p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-brand-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Account & safety</h3>
          </div>
          <div className="mt-5 space-y-3">
            <Link to="/contacts" className="flex items-center justify-between rounded-2xl border border-theme p-4 text-sm font-semibold transition hover:border-brand-500/40">
              <span className="flex items-center gap-3"><BellRing size={17} className="text-brand-500" /> Manage emergency contacts</span>
              <span className="text-faint">→</span>
            </Link>
            <p className="rounded-2xl border border-theme p-4 text-xs leading-relaxed text-muted">
              No sender name is required. SOS texts share your current GPS location with contacts who
              have agreed to receive emergency alerts.
            </p>
          </div>
        </section>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/8 p-4 text-xs leading-relaxed text-sky-500">
        <Info size={17} className="mt-0.5 shrink-0" />
        <div>
          <strong>Privacy note.</strong> Your live position is sent to the server only when you trigger
          an alert or explicitly enable live sharing. Sharing stops when this tab is closed — browsers
          do not allow reliable background GPS tracking from a normal web page. This student prototype
          is not a replacement for official emergency services.
        </div>
      </div>
    </div>
  )
}
