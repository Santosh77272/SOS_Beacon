const PREFIX = 'sosbeacon.'

export function getPreference(key, fallback) {
  const value = localStorage.getItem(`${PREFIX}${key}`)
  if (value === null) return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export function setPreference(key, value) {
  localStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value))
  window.dispatchEvent(new CustomEvent('sos:preferences', { detail: { key, value } }))
}
