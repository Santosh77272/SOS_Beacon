import { useCallback, useEffect, useRef, useState } from 'react'

export function useShakeDetection({ enabled = false, sensitivity = 5, onShake } = {}) {
  const supported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window
  const needsPermission =
    supported && typeof window.DeviceMotionEvent.requestPermission === 'function'

  const [permission, setPermission] = useState(() => {
    if (!supported) return 'unsupported'
    return needsPermission ? 'prompt' : 'granted'
  })
  const [listening, setListening] = useState(false)
  const [lastShakeAt, setLastShakeAt] = useState(null)

  const lastTriggered = useRef(0)
  const onShakeRef = useRef(onShake)
  useEffect(() => {
    onShakeRef.current = onShake
  }, [onShake])

  // Sensitivity 1 = gentle (low threshold), 10 = firm (high threshold).
  const threshold = Number((6 + (Number(sensitivity) - 1) * 2.6).toFixed(1))

  const requestPermission = useCallback(async () => {
    if (!supported) return 'unsupported'
    if (!needsPermission) {
      setPermission('granted')
      return 'granted'
    }
    try {
      const result = await window.DeviceMotionEvent.requestPermission()
      setPermission(result)
      return result
    } catch {
      setPermission('denied')
      return 'denied'
    }
  }, [supported, needsPermission])

  useEffect(() => {
    if (!enabled || !listening || permission !== 'granted') return undefined

    const handleMotion = (event) => {
      const accel = event.accelerationIncludingGravity || event.acceleration
      if (!accel) return
      const delta =
        Math.abs(accel.x || 0) + Math.abs(accel.y || 0) + Math.abs(accel.z || 0)
      const now = Date.now()
      if (delta > threshold && now - lastTriggered.current > 3000) {
        lastTriggered.current = now
        setLastShakeAt(now)
        onShakeRef.current?.()
      }
    }

    window.addEventListener('devicemotion', handleMotion)
    return () => window.removeEventListener('devicemotion', handleMotion)
  }, [enabled, listening, permission, threshold])

  return {
    supported,
    needsPermission,
    permission,
    listening,
    lastShakeAt,
    threshold,
    requestPermission,
    start: () => setListening(true),
    stop: () => setListening(false),
  }
}
