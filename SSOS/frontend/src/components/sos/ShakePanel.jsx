import { useEffect, useState } from 'react'
import { Smartphone, ToggleLeft, ToggleRight, Vibrate, ShieldCheck, AlertTriangle } from 'lucide-react'
import { toast } from 'react-toastify'
import { useShakeDetection } from '../../hooks/useShakeDetection'
import { useSOS } from '../../context/SOSContext'
import { usePreferences } from '../../context/PreferencesContext'

export default function ShakePanel() {
  const { startSOS, phase } = useSOS()
  const { preferences, setPreference } = usePreferences()
  const enabled = preferences.shakeEnabled
  const [sensitivity, setSensitivity] = useState(preferences.shakeSensitivity)

  const shake = useShakeDetection({
    enabled,
    sensitivity,
    onShake: () => {
      toast.info('Shake detected — capturing a fresh GPS fix for SOS.')
      startSOS('shake')
    },
  })

  // The listener is managed here, but the enabled state is persisted globally.
  useEffect(() => {
    if (enabled && shake.permission === 'granted') shake.start()
    return () => shake.stop()
  }, [enabled, shake.permission]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggle = async () => {
    if (enabled) {
      shake.stop()
      setPreference('shakeEnabled', false)
      toast.info('Shake detection disabled.')
      return
    }

    const result = await shake.requestPermission()
    if (result === 'denied') {
      toast.error('Motion permission was denied. Enable it in your browser settings.')
      return
    }
    if (result === 'unsupported') {
      toast.error('This device does not support motion sensors.')
      return
    }
    shake.start()
    setPreference('shakeEnabled', true)
    toast.success('Shake detection enabled.')
  }

  return (
    <section className="glass card-hover p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Vibrate size={18} className="text-brand-500" />
          <h2 className="text-sm font-bold uppercase tracking-wider">Shake detection</h2>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          disabled={!shake.supported || phase === 'locating' || phase === 'sending'}
          className="flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand-500 disabled:opacity-40"
        >
          {enabled ? <ToggleRight size={30} className="text-brand-500" /> : <ToggleLeft size={30} />}
          {enabled ? 'Enabled' : 'Disabled'}
        </button>
      </div>

      {!shake.supported && (
        <div className="mt-4 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 text-xs text-amber-500">
          <AlertTriangle size={16} className="shrink-0" />
          <span>
            Motion sensors are not available in this browser or device. Shake detection is
            unavailable — the manual SOS button remains fully functional.
          </span>
        </div>
      )}

      {shake.supported && (
        <>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Shake your device to trigger the same GPS and SMS workflow. Accurate fixes send immediately;
            coarse fixes must be confirmed.
          </p>

          {shake.needsPermission && shake.permission === 'prompt' && (
            <p className="mt-3 flex gap-2 rounded-xl border border-sky-500/25 bg-sky-500/8 p-3 text-xs text-sky-500">
              <Smartphone size={16} className="shrink-0" />
              iOS requires you to grant motion permission. Tap “Disabled” above and accept the
              browser prompt.
            </p>
          )}

          <div className="mt-5">
            <div className="flex items-center justify-between">
              <label htmlFor="sensitivity" className="label !mb-0">Sensitivity</label>
              <span className="text-xs font-bold text-brand-500">{sensitivity}/10</span>
            </div>
            <input
              id="sensitivity"
              type="range"
              min="1"
              max="10"
              value={sensitivity}
              onChange={(event) => {
                const value = Number(event.target.value)
                setSensitivity(value)
                setPreference('shakeSensitivity', value)
              }}
              className="mt-2 w-full accent-[#ef3b4e]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-faint">
              <span>Gentle shake</span>
              <span>Firm shake</span>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-theme px-3 py-2.5 text-xs text-muted">
            <ShieldCheck size={15} className="shrink-0 text-emerald-500" />
            {enabled
              ? shake.listening
                ? 'Listening for motion. Repeated triggers are blocked for 3 seconds.'
                : 'Enable the listener to start detection.'
              : 'Disabled — no motion events are being read.'}
          </div>
        </>
      )}
    </section>
  )
}
