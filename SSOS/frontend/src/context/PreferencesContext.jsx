import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getPreference, setPreference as persist } from '../utils/preferences'

const PreferencesContext = createContext(null)

const DEFAULTS = {
  shakeEnabled: false,
  shakeSensitivity: 5,
  highAccuracy: true,
  soundAlerts: true,
}

export function PreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(() => ({
    shakeEnabled: getPreference('shakeEnabled', DEFAULTS.shakeEnabled),
    shakeSensitivity: getPreference('shakeSensitivity', DEFAULTS.shakeSensitivity),
    highAccuracy: getPreference('highAccuracy', DEFAULTS.highAccuracy),
    soundAlerts: getPreference('soundAlerts', DEFAULTS.soundAlerts),
  }))

  useEffect(() => {
    const sync = (event) => {
      const { key, value } = event.detail
      setPreferences((current) => ({ ...current, [key]: value }))
    }
    window.addEventListener('sos:preferences', sync)
    return () => window.removeEventListener('sos:preferences', sync)
  }, [])

  const setPreference = useCallback((key, value) => {
    persist(key, value)
    setPreferences((current) => ({ ...current, [key]: value }))
  }, [])

  return (
    <PreferencesContext.Provider value={{ preferences, setPreference }}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const context = useContext(PreferencesContext)
  if (!context) throw new Error('usePreferences must be used inside PreferencesProvider')
  return context
}
