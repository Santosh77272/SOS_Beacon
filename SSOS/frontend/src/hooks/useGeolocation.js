import { useCallback, useEffect, useRef, useState } from 'react'
import {
  GPS_FIX_WINDOW_MS,
  GPS_HIGH_ACCURACY,
  GPS_ACCURACY_GOOD_MAX,
  GPS_MAXIMUM_AGE_MS,
  GPS_MAX_WAIT_MS,
  GPS_MESSAGES,
  GPS_TARGET_ACCURACY,
  GPS_TIMEOUT_MS,
  isValidAccuracy,
} from '../utils/gpsAccuracy'

const MIN_SAMPLES = 1

export function buildMapLink(latitude, longitude) {
  return `https://www.google.com/maps?q=${Number(latitude).toFixed(6)},${Number(longitude).toFixed(6)}`
}

export function toLocation(position) {
  const { latitude, longitude, accuracy, altitude, heading, speed } = position.coords
  return {
    latitude,
    longitude,
    // A 0/missing accuracy is not a real reading — do not let it propagate.
    accuracy: isValidAccuracy(accuracy) ? accuracy : null,
    altitude,
    heading,
    speed,
    timestamp: position.timestamp,
    capturedAt: new Date(position.timestamp).toISOString(),
    mapLink: buildMapLink(latitude, longitude),
  }
}

function friendlyError(error) {
  switch (error?.code) {
    case 1:
      return GPS_MESSAGES.denied
    case 2:
      return GPS_MESSAGES.unavailable
    case 3:
      return GPS_MESSAGES.timeout
    default:
      return error?.message || 'Could not determine your location.'
  }
}

/**
 * Fast, fresh GPS capture using watchPosition().
 *
 * - Uses only fresh fixes (maximumAge 0), never cached coordinates.
 * - Uses a 3-second best-effort window and keeps the best fresh fix in that time.
 * - A 0/missing accuracy does not discard coordinates during capture, but it
 *   is reported as "Unknown" and cannot be submitted as an SOS fix.
 * - Hard cap of 3 s, then fails with a clear retry message.
 * - Cancels the watch and all timers on completion, replacement or unmount.
 */
export function useGeolocation() {
  const supported = typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
  const [location, setLocation] = useState(null)
  const [status, setStatus] = useState(supported ? 'idle' : 'unsupported')
  const [error, setError] = useState('')
  const [liveAccuracy, setLiveAccuracy] = useState(null)
  const [samples, setSamples] = useState(0)

  const watchRef = useRef(null)
  const maxWaitRef = useRef(null)
  const fixWindowRef = useRef(null)
  const generationRef = useRef(0)
  const bestRef = useRef(null)
  const sampleCountRef = useRef(0)
  const pendingRef = useRef(null)

  const cleanup = useCallback(() => {
    if (watchRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }
    if (maxWaitRef.current) {
      clearTimeout(maxWaitRef.current)
      maxWaitRef.current = null
    }
    if (fixWindowRef.current) {
      clearTimeout(fixWindowRef.current)
      fixWindowRef.current = null
    }
  }, [])

  // Stop any in-flight capture (e.g. when the user cancels an SOS).
  const cancelLocation = useCallback(() => {
    generationRef.current += 1
    cleanup()
    const pending = pendingRef.current
    pendingRef.current = null
    if (pending) pending.reject(new Error('GPS search cancelled.'))
    setStatus('idle')
    setError('')
  }, [cleanup])

  const requestLocation = useCallback(
    (options = {}) => {
      if (!supported) {
        const message = 'This browser does not support the Geolocation API.'
        setStatus('unsupported')
        setError(message)
        return Promise.reject(new Error(message))
      }
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        const message = GPS_MESSAGES.insecureContext
        setStatus('error')
        setError(message)
        return Promise.reject(new Error(message))
      }

      // Supersede any previous request so stale callbacks are ignored.
      generationRef.current += 1
      cleanup()
      const previous = pendingRef.current
      pendingRef.current = null
      if (previous) previous.reject(new Error('A newer GPS request was started.'))

      const generation = generationRef.current
      const targetAccuracy = options.targetAccuracy ?? GPS_TARGET_ACCURACY
      const maxWaitMs = options.maxWaitMs ?? GPS_MAX_WAIT_MS
      const fixWindowMs = options.fixWindowMs ?? GPS_FIX_WINDOW_MS

      setStatus('locating')
      setError('')
      setLiveAccuracy(null)
      setSamples(0)
      bestRef.current = null
      sampleCountRef.current = 0

      return new Promise((resolve, reject) => {
        pendingRef.current = { resolve, reject }

        let finished = false
        const settle = (value) => {
          if (finished || generation !== generationRef.current) return
          finished = true
          cleanup()
          pendingRef.current = null
          setLocation(value)
          setStatus('ready')
          resolve(value)
        }

        const fail = (message) => {
          if (finished || generation !== generationRef.current) return
          finished = true
          cleanup()
          pendingRef.current = null
          setStatus('error')
          setError(message)
          reject(new Error(message))
        }

        // Rank fixes by accuracy, but a fix without a numeric accuracy is
        // still usable — its accuracy is simply shown as "Unknown".
        const rank = (accuracy) => (isValidAccuracy(accuracy) ? Number(accuracy) : Infinity)
        let firstFixAt = null
        let lastGeoError = null

        try {
          watchRef.current = navigator.geolocation.watchPosition(
            (position) => {
              if (finished || generation !== generationRef.current) return
              const next = toLocation(position)
              // Only real coordinates are accepted. Cached/fabricated fixes
              // are never used as a fallback.
              if (!Number.isFinite(next.latitude) || !Number.isFinite(next.longitude)) return

              sampleCountRef.current += 1
              setSamples(sampleCountRef.current)
              setLiveAccuracy(
                isValidAccuracy(next.accuracy) ? Math.round(next.accuracy) : null,
              )

              if (!bestRef.current || rank(next.accuracy) < rank(bestRef.current.accuracy)) {
                bestRef.current = next
              }

              if (firstFixAt === null) {
                firstFixAt = Date.now()
                fixWindowRef.current = setTimeout(() => {
                  const accuracy = bestRef.current?.accuracy
                  if (
                    bestRef.current &&
                    (!isValidAccuracy(accuracy) || accuracy <= GPS_ACCURACY_GOOD_MAX)
                  ) {
                    settle(bestRef.current)
                  }
                }, fixWindowMs)
              }

              const goodEnough =
                isValidAccuracy(bestRef.current.accuracy) &&
                bestRef.current.accuracy <= targetAccuracy
              if (goodEnough && sampleCountRef.current >= MIN_SAMPLES) {
                settle(bestRef.current)
              }
            },
            (geoError) => {
              if (finished || generation !== generationRef.current) return
              lastGeoError = geoError
              if (geoError?.code === 1) {
                fail(GPS_MESSAGES.denied)
                return
              }
              setError(friendlyError(geoError))
            },
            {
              ...options.positionOptions,
              enableHighAccuracy: GPS_HIGH_ACCURACY,
              maximumAge: GPS_MAXIMUM_AGE_MS,
              timeout: GPS_TIMEOUT_MS,
            },
          )
        } catch (err) {
          fail(err?.message || 'Could not start GPS.')
          return
        }

        maxWaitRef.current = setTimeout(() => {
          if (finished || generation !== generationRef.current) return
          if (bestRef.current) settle(bestRef.current)
          else fail(lastGeoError ? friendlyError(lastGeoError) : GPS_MESSAGES.noValidFix)
        }, maxWaitMs)
      })
    },
    [cleanup, supported],
  )

  useEffect(() => () => cleanup(), [cleanup])

  return {
    supported,
    location,
    status,
    error,
    liveAccuracy,
    samples,
    requestLocation,
    cancelLocation,
    setLocation,
  }
}
