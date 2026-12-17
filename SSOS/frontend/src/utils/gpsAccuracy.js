// Allow time for a coarse network fix to be replaced by a device GPS fix.
export const GPS_FIX_WINDOW_MS = 3000
export const GPS_MAX_WAIT_MS = 3000
export const GPS_TIMEOUT_MS = 30000
export const GPS_HIGH_ACCURACY = true
export const GPS_MAXIMUM_AGE_MS = 0 // Never reuse a cached position

// Spec accuracy bands: 0–10 m = High, 11–30 m = Good, above 30 m = Low.
// The "target accuracy" goal is the highest band boundary: we stop refining
// the fix once accuracy reaches 10 m.
export const GPS_TARGET_ACCURACY = 10
export const GPS_ACCURACY_HIGH_MAX = 10
export const GPS_ACCURACY_GOOD_MAX = 30
export const GPS_ACCURACY_VERY_LOW_MIN = 1000

// Live/emulated locations often report accuracy = 0, which is not a real
// distance. Such values are treated as "no reading" and never shown as "0 m".
export const MIN_VALID_ACCURACY = 1 // metres

export const GPS_MESSAGES = {
  searching: 'Getting your current location…',
  acquired: 'GPS location acquired.',
  high: 'High accuracy — your location is within 10 m.',
  good: 'Good accuracy — your location is within 30 m.',
  low: 'Low accuracy — location error is above 30 m. Retry GPS or send only if you are certain of your location.',
  veryLow: 'Very coarse location. Enable precise location/GPS and try again outdoors; this fix may be network-based.',
  unknown: 'Location accuracy is unknown.',
  denied: 'Location access is blocked. Allow location for this site in your browser settings, then retry.',
  unavailable: 'Your device could not determine your location. Turn on device Location Services/GPS and try again near a window or outdoors.',
  timeout: 'Location request timed out. Check device Location Services/GPS and your signal, then retry.',
  insecureContext: 'Location requires a secure connection. Open this site using HTTPS or localhost.',
  noValidFix: 'No GPS position was received. Allow location for this site, turn on device Location Services/GPS, and retry.',
}

// True only for a finite, positive accuracy value that can be displayed.
// It does NOT decide whether a fix is accepted.
export function isValidAccuracy(accuracy) {
  const value = Number(accuracy)
  return Number.isFinite(value) && value >= MIN_VALID_ACCURACY
}

export function getAccuracyLevel(accuracy) {
  if (!isValidAccuracy(accuracy)) {
    return { key: 'unknown', label: 'Accuracy unknown', message: GPS_MESSAGES.unknown }
  }
  const value = Number(accuracy)
  if (value > GPS_ACCURACY_VERY_LOW_MIN) {
    return { key: 'very-low', label: 'Very Low Accuracy', message: GPS_MESSAGES.veryLow }
  }
  if (value > GPS_ACCURACY_GOOD_MAX) {
    return { key: 'low', label: 'Low Accuracy', message: GPS_MESSAGES.low }
  }
  if (value > GPS_ACCURACY_HIGH_MAX) {
    return { key: 'good', label: 'Good Accuracy', message: GPS_MESSAGES.good }
  }
  return { key: 'high', label: 'High Accuracy', message: GPS_MESSAGES.high }
}

export function isLowAccuracy(accuracy) {
  if (!isValidAccuracy(accuracy)) return true
  return Number(accuracy) > GPS_ACCURACY_GOOD_MAX
}
