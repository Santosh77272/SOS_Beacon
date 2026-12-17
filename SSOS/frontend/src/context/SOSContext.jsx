import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { toast } from 'react-toastify'
import { useGeolocation, toLocation } from '../hooks/useGeolocation'
import { sosService } from '../services/sosService'
import {
  socketJoinAlert,
  socketLeaveAlert,
  socketOnOwnerUpdate,
} from '../services/socketService'
import {
  GPS_HIGH_ACCURACY,
  GPS_MAXIMUM_AGE_MS,
  GPS_MESSAGES,
  GPS_TIMEOUT_MS,
  isLowAccuracy,
  isValidAccuracy,
} from '../utils/gpsAccuracy'
import { useAuth } from './AuthContext'

const SOSContext = createContext(null)

// Merge a live-push snapshot (socket) into the local alert state.
function mergeAlertUpdate(alert, update) {
  if (!update) return alert
  if (update.canceled) {
    return { ...alert, status: 'cancelled', liveSharing: false }
  }
  return {
    ...alert,
    latitude: update.latitude ?? alert.latitude,
    longitude: update.longitude ?? alert.longitude,
    accuracy: update.accuracy ?? alert.accuracy,
    mapLink: update.mapLink || alert.mapLink,
    status: update.status || alert.status,
    liveSharing: update.liveSharing ?? alert.liveSharing,
    locationUpdates: update.locationUpdates
      ? update.locationUpdates.slice(-30)
      : alert.locationUpdates,
  }
}

export function SOSProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const geo = useGeolocation()
  const { supported: geoSupported, setLocation: geoSetLocation } = geo

  const [phase, setPhase] = useState('idle') // idle | locating | confirm | sending | result
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [activeAlert, setActiveAlert] = useState(null)
  const [liveSharing, setLiveSharing] = useState(false)

  const pendingRef = useRef(null)
  const sendingRef = useRef(false)
  const liveWatchRef = useRef(null)
  const lastLiveSentRef = useRef(0)
  const ownerUnsubRef = useRef(null)
  const dashWatchRef = useRef(null)

  // Passive display tracking while the user is on the dashboard: watchPosition
  // keeps the map marker moving and LocationPanel up to date. Location is
  // never uploaded anywhere unless the user opens an SOS or live sharing.
  const enableDashboardTracking = useCallback(() => {
    if (!geoSupported || dashWatchRef.current) return
    dashWatchRef.current = navigator.geolocation.watchPosition(
      (position) => geoSetLocation(toLocation(position)),
      (geoError) => console.warn('[sos] dashboard GPS error:', geoError?.message),
      {
        enableHighAccuracy: GPS_HIGH_ACCURACY,
        maximumAge: GPS_MAXIMUM_AGE_MS,
        timeout: GPS_TIMEOUT_MS,
      },
    )
  }, [geoSupported, geoSetLocation])

  const disableDashboardTracking = useCallback(() => {
    if (!dashWatchRef.current) return
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(dashWatchRef.current)
    }
    dashWatchRef.current = null
  }, [])

  useEffect(() => () => disableDashboardTracking(), [disableDashboardTracking])

  const stopLiveTimer = useCallback(() => {
    if (liveWatchRef.current !== null) {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(liveWatchRef.current)
      }
      liveWatchRef.current = null
    }
    lastLiveSentRef.current = 0
  }, [])

  const startLiveTracking = useCallback((alertId, intervalMs) => {
    if (!geoSupported || !navigator.geolocation) {
      throw new Error('This browser does not support live GPS tracking.')
    }

    stopLiveTimer()
    let errorReported = false
    liveWatchRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        const next = toLocation(position)
        geoSetLocation(next)
        if (!isValidAccuracy(next.accuracy)) {
          console.warn('[sos] live GPS fix omitted: accuracy is unavailable')
          return
        }

        const now = Date.now()
        if (now - lastLiveSentRef.current < intervalMs) return
        lastLiveSentRef.current = now
        try {
          const update = await sosService.updateLocation({
            alertId,
            latitude: next.latitude,
            longitude: next.longitude,
            accuracy: next.accuracy,
            capturedAt: next.capturedAt,
          })
          setActiveAlert(update.alert)
        } catch (updateError) {
          console.warn('[sos] live location update skipped:', updateError.message)
        }
      },
      (geoError) => {
        console.warn('[sos] live GPS error:', geoError?.message)
        if (errorReported) return
        errorReported = true
        const message = geoError?.code === 1
          ? GPS_MESSAGES.denied
          : geoError?.code === 2
            ? GPS_MESSAGES.unavailable
            : GPS_MESSAGES.timeout
        toast.warning(`Live location updates may be delayed. ${message}`)
        if (geoError?.code === 1) {
          stopLiveTimer()
          setLiveSharing(false)
          sosService.setLiveSharing({ alertId, enabled: false })
            .then((data) => setActiveAlert(data.alert))
            .catch((disableError) => console.error('[sos] could not pause live sharing:', disableError.message))
        }
      },
      {
        enableHighAccuracy: GPS_HIGH_ACCURACY,
        maximumAge: GPS_MAXIMUM_AGE_MS,
        timeout: GPS_TIMEOUT_MS,
      },
    )
  }, [geoSupported, geoSetLocation, stopLiveTimer])

  useEffect(
    () => () => {
      stopLiveTimer()
    },
    [stopLiveTimer],
  )

  const captureAndConfirm = useCallback(
    async (trigger) => {
      sendingRef.current = false
      setError('')
      setPhase('locating')

      try {
        // Always capture a fresh, high-accuracy position (maximumAge: 0).
        // Cached, fixed, IP-based or previously saved coordinates are never used.
        const location = await geo.requestLocation()
        pendingRef.current = { location, trigger }
        setPhase('confirm')
      } catch (locError) {
        pendingRef.current = null
        setError(locError.message)
        setPhase('idle')
        toast.error(locError.message)
      }
    },
    [geo],
  )

  const startSOS = useCallback(
    (trigger = 'manual') => {
      if (!isAuthenticated) {
        toast.error('Please log in before sending an SOS alert.')
        return
      }
      if (activeAlert?.status === 'active') {
        toast.info('An SOS alert is already active. Manage it before starting another.')
        return
      }
      if (['locating', 'confirm', 'sending'].includes(phase)) return
      captureAndConfirm(trigger)
    },
    [activeAlert, captureAndConfirm, isAuthenticated, phase],
  )

  // Re-run the GPS search from the confirmation screen (e.g. accuracy was low).
  const retryLocation = useCallback(() => {
    if (!isAuthenticated) return
    if (['locating', 'sending'].includes(phase)) return
    const trigger = pendingRef.current?.trigger || 'manual'
    captureAndConfirm(trigger)
  }, [captureAndConfirm, isAuthenticated, phase])

  const confirmSOS = useCallback(async ({ allowLowAccuracy = false } = {}) => {
    const pending = pendingRef.current
    if (!pending || sendingRef.current) return
    if (!isValidAccuracy(pending.location.accuracy)) {
      const message = 'GPS did not provide a valid accuracy reading. Retry GPS before sending SOS.'
      setError(message)
      toast.error(message)
      return
    }
    if (isLowAccuracy(pending.location.accuracy) && !allowLowAccuracy) {
      const message = 'GPS accuracy is too low. Retry GPS or explicitly confirm the approximate location.'
      setError(message)
      toast.error(message)
      return
    }
    sendingRef.current = true
    setPhase('sending')
    setError('')

    try {
      const data = await sosService.sendAlert({
        latitude: pending.location.latitude,
        longitude: pending.location.longitude,
        accuracy: pending.location.accuracy,
        // Lets the backend reject stale coordinates if sending was delayed.
        capturedAt: pending.location.capturedAt,
        trigger: pending.trigger,
        allowLowAccuracy,
      })
      setResult(data)
      setActiveAlert(data.alert)
      setPhase('result')
      pendingRef.current = null
      setLiveSharing(Boolean(data.alert.liveSharing))

      // Live updates: stream the alert's position/status to the owner
      // browser over the socket (same payload as POST /sos/location-update).
      ownerUnsubRef.current = socketOnOwnerUpdate(data.alert.id, (update) => {
        setActiveAlert((current) =>
          current?.id === data.alert.id ? mergeAlertUpdate(current, update) : current,
        )
      })
      socketJoinAlert(data.alert.id)

      if (data.alert.liveSharing) {
        try {
          startLiveTracking(data.alert.id, data.locationUpdateIntervalMs || 20000)
        } catch (trackingError) {
          console.error('[sos] live tracking could not start:', trackingError.message)
          setLiveSharing(false)
          toast.warning('SOS was sent, but live GPS tracking could not start.')
          try {
            const stopped = await sosService.setLiveSharing({ alertId: data.alert.id, enabled: false })
            setActiveAlert(stopped.alert)
          } catch (disableError) {
            console.error('[sos] could not disable unavailable live sharing:', disableError.message)
          }
        }
      }

      if (data.allFailed) {
        toast.error('SMS submission failed. Check the provider configuration and try again.')
      } else if (data.summary?.failed > 0) {
        toast.warning(`Alert submitted. ${data.summary.failed} SMS notification(s) failed.`)
      } else {
        toast.success('Emergency alerts submitted to your saved emergency contacts.')
      }
    } catch (err) {
      const message = err.status === 409 ? err.message : `Could not send SOS alert. ${err.message}`
      setError(message)
      setPhase('idle')
      pendingRef.current = null
      toast.error(message)
    } finally {
      sendingRef.current = false
    }
  }, [startLiveTracking])

  // Send an acceptable fresh fix immediately; coarse fixes still require confirmation.
  useEffect(() => {
    if (phase !== 'confirm') return undefined
    const pending = pendingRef.current
    if (!pending || isLowAccuracy(pending.location?.accuracy)) return undefined
    if (!sendingRef.current) confirmSOS()
    return undefined
  }, [phase, confirmSOS])

  const cancelSOS = useCallback(() => {
    geo.cancelLocation()
    pendingRef.current = null
    sendingRef.current = false
    setPhase('idle')
    setError('')
    toast.info('SOS cancelled before activation — no alert was sent.')
  }, [geo])

  const resetSOS = useCallback(() => {
    if (activeAlert?.status === 'active') {
      geo.cancelLocation()
      pendingRef.current = null
      setPhase('idle')
      setResult(null)
      setError('')
      return
    }
    stopLiveTimer()
    geo.cancelLocation()
    pendingRef.current = null
    setPhase('idle')
    setResult(null)
    setActiveAlert(null)
    setLiveSharing(false)
    setError('')
    ownerUnsubRef.current?.()
    ownerUnsubRef.current = null
  }, [activeAlert, geo, stopLiveTimer])

  const dismissSOS = useCallback(() => {
    geo.cancelLocation()
    pendingRef.current = null
    setPhase('idle')
    setResult(null)
    setError('')
  }, [geo])

  const cancelActiveAlert = useCallback(async () => {
    if (!activeAlert) return
    try {
      const data = await sosService.cancel(activeAlert.id)
      setActiveAlert(data.alert)
      setResult((current) => (current ? { ...current, alert: data.alert } : current))
      setLiveSharing(false)
      stopLiveTimer()
      socketLeaveAlert(activeAlert.id)
      ownerUnsubRef.current?.()
      ownerUnsubRef.current = null
      toast.success('Alert cancelled. A follow-up message was submitted to your contacts.')
    } catch (err) {
      toast.error(err.message)
    }
  }, [activeAlert, stopLiveTimer])

  const enableLiveSharing = useCallback(async () => {
    if (!activeAlert || activeAlert.status !== 'active' || liveSharing) return
    let enabledAlertId = null
    try {
      const data = await sosService.setLiveSharing({ alertId: activeAlert.id, enabled: true })
      enabledAlertId = data.alert.id
      setActiveAlert(data.alert)
      setLiveSharing(true)
      // Start receiving push updates for this alert while sharing is on.
      socketJoinAlert(data.alert.id)
      const intervalMs = result?.locationUpdateIntervalMs || 20000
      startLiveTracking(data.alert.id, intervalMs)
      toast.success('Live location sharing enabled.')
    } catch (err) {
      if (enabledAlertId) {
        stopLiveTimer()
        setLiveSharing(false)
        try {
          const stopped = await sosService.setLiveSharing({ alertId: enabledAlertId, enabled: false })
          setActiveAlert(stopped.alert)
        } catch (disableError) {
          console.error('[sos] could not disable live sharing:', disableError.message)
        }
      }
      toast.error(err.message)
    }
  }, [activeAlert, liveSharing, result, startLiveTracking, stopLiveTimer])

  const disableLiveSharing = useCallback(async () => {
    if (!activeAlert) return
    stopLiveTimer()
    try {
      const data = await sosService.setLiveSharing({ alertId: activeAlert.id, enabled: false })
      setActiveAlert(data.alert)
      setLiveSharing(false)
      toast.info('Live location sharing paused.')
    } catch (err) {
      toast.error(err.message)
    }
  }, [activeAlert, stopLiveTimer])

  const value = {
    ...geo,
    phase,
    error,
    result,
    activeAlert,
    liveSharing,
    startSOS,
    retryLocation,
    confirmSOS,
    cancelSOS,
    resetSOS,
    cancelActiveAlert,
    dismissSOS,
    enableLiveSharing,
    disableLiveSharing,
    enableDashboardTracking,
    disableDashboardTracking,
  }

  return <SOSContext.Provider value={value}>{children}</SOSContext.Provider>
}

export function useSOS() {
  const context = useContext(SOSContext)
  if (!context) throw new Error('useSOS must be used inside SOSProvider')
  return context
}
