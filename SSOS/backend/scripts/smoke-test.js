/**
 * End-to-end API smoke test (requires a running server and test Supabase users).
 * Set TEST_USER_EMAIL/PASSWORD and TEST_ADMIN_EMAIL/PASSWORD in backend/.env.
 */
const assert = require('node:assert/strict')
const { createClient } = require('@supabase/supabase-js')
const env = require('../config/env')

const BASE = process.env.TEST_API_URL || 'http://localhost:5000/api'
const CALLBACK_TOKEN = env.statusCallbackToken
const testEmail = process.env.TEST_USER_EMAIL
const testPassword = process.env.TEST_USER_PASSWORD
const adminEmail = process.env.TEST_ADMIN_EMAIL
const adminPassword = process.env.TEST_ADMIN_PASSWORD

let token = ''
let adminToken = ''
let passed = 0
const phoneSeed = String(Date.now()).slice(-8)

async function signIn(email, password) {
  const client = createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) return { error }
  if (!data.session?.access_token) return { error: new Error('No active session; confirm the account email first.') }
  return { token: data.session.access_token }
}

async function request(method, path, body, authToken = token, extraHeaders = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...extraHeaders,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let data
  try {
    data = await response.json()
  } catch {
    data = {}
  }
  return { status: response.status, data }
}

function check(name, condition, detail) {
  assert.ok(condition, `${name}: ${detail || 'assertion failed'}`)
  passed += 1
  console.log(`  ✓ ${name}`)
}

async function main() {
  if (!env.supabaseUrl || !env.supabasePublishableKey || !testEmail || !testPassword || !adminEmail || !adminPassword) {
    throw new Error('Configure Supabase keys, test-user credentials, and test-admin credentials in backend/.env.')
  }
  if (!CALLBACK_TOKEN) throw new Error('Set STATUS_CALLBACK_TOKEN in backend/.env and private.callback_secrets in Supabase.')
  console.log(`\nSOS Beacon API smoke test → ${BASE}\n`)

  // 1. Supabase Auth and API session
  const userLogin = await signIn(testEmail, testPassword)
  check('Supabase Auth login succeeds', Boolean(userLogin.token), userLogin.error?.message)
  token = userLogin.token
  const badLogin = await signIn(testEmail, `${testPassword}-wrong`)
  check('wrong password rejected by Supabase Auth', Boolean(badLogin.error))

  let res = await request('GET', '/auth/me')
  check('GET /auth/me returns profile', res.status === 200 && res.data.user.email === testEmail)

  res = await request('GET', '/contacts', undefined, '')
  check('protected route requires auth', res.status === 401, JSON.stringify(res.data))

  // 2. Contacts — saved directly, no OTP / verification SMS
  const created = []
  for (const [index, name] of ['Primary Contact', 'Second Contact'].entries()) {
    const phone = `+919${phoneSeed}${index}`
    res = await request('POST', '/contacts', { name, phone, relationship: 'Family', consent: true, isPrimary: created.length === 0 })
    check(`add contact ${name}`, res.status === 201 && res.data.contact, JSON.stringify(res.data))
    check(`contact ${name} saved immediately without OTP`, res.data.contact && !res.data.verification && !('verified' in res.data.contact), JSON.stringify(res.data))
    created.push(res.data.contact)
  }

  res = await request('POST', '/contacts', { name: 'Third Contact', phone: `+919${phoneSeed}3`, consent: true })
  check('add third contact without verification', res.status === 201 && res.data.contact.consent === true)
  const third = res.data.contact
  created.push(third)

  res = await request('POST', '/contacts', { name: 'No Consent', phone: `+919${phoneSeed}4`, consent: false })
  check('consent can be set to false', res.status === 201 && res.data.contact.consent === false)
  created.push(res.data.contact)

  // OTP endpoints must no longer exist.
  res = await request('POST', `/contacts/${third.id}/verify`, { code: '123456' })
  check('contact verify endpoint removed (404)', res.status === 404, JSON.stringify(res.data))
  res = await request('POST', '/auth/send-otp', { phone: '+919123456789' })
  check('phone OTP endpoint removed (404)', res.status === 404, JSON.stringify(res.data))

  res = await request('PUT', `/contacts/${third.id}`, {
    name: 'Third Contact Updated', phone: third.phone, relationship: 'Friend', consent: true, isPrimary: false,
  })
  check('edit contact', res.status === 200 && res.data.contact.name === 'Third Contact Updated')

  // 3. Input validation
  res = await request('POST', '/sos/send', { latitude: 999, longitude: 80, mapLink: 'x' })
  check('invalid latitude rejected by server', res.status === 400, JSON.stringify(res.data))

  // 4. SOS alert
  res = await request('POST', '/sos/send', {
    latitude: 13.0827,
    longitude: 80.2707,
    accuracy: 15,
    mapLink: 'https://evil.example/not-trusted',
    trigger: 'manual',
  })
  check('SOS alert created', res.status === 201 && res.data.alert, JSON.stringify(res.data))
  check('all saved consented contacts notified', res.data.notifications.length === 3, JSON.stringify(res.data.notifications))
  check('server generates its own Google Maps link', res.data.alert.mapLink.startsWith('https://www.google.com/maps?q=13.082700,80.270700'))
  check('provider is mock (no real SMS sent)', res.data.provider === 'mock', JSON.stringify(res.data.provider) + ' status=' + res.status)
  check('delivery is not claimed', res.data.summary.delivered === 0)
  const alertId = res.data.alert.id

  res = await request('POST', '/sos/send', { latitude: 13.0827, longitude: 80.2707 })
  check('duplicate SOS blocked', res.status === 409, JSON.stringify(res.data))

  res = await request('GET', '/sos/history')
  check('history returns the alert', res.status === 200 && res.data.alerts.some((alert) => alert.id === alertId))

  res = await request('GET', `/sos/${alertId}`)
  // SMS logs include alert logs plus the activity log (type: system) — count the SMS ones.
  check('alert detail includes SMS logs', res.status === 200 && res.data.smsLogs.filter((l) => l.type === 'alert').length === 3)
  const sid = res.data.smsLogs.find((l) => l.twilioMessageSid)?.twilioMessageSid
  check('SMS log has provider message SID', Boolean(sid))

  res = await request('POST', '/sos/location-update', {
    alertId, latitude: 13.09, longitude: 80.28, accuracy: 12,
  })
  check('live location update accepted', res.status === 200 && res.data.alert.locationUpdates.length === 1)

  res = await request('POST', '/sos/live-sharing', { alertId, enabled: true })
  check('live sharing can be enabled', res.status === 200 && res.data.alert.liveSharing === true)

  // 5a. Live tracking link + public share view
  res = await request('GET', `/sos/${alertId}/live-link`)
  check('owner gets live tracking link', res.status === 200 && typeof res.data.liveShareUrl === 'string' && /\/tracking\/[0-9a-f]{24}\?token=/.test(res.data.liveShareUrl), JSON.stringify(res.data).slice(0, 200))
  const shareToken = res.status === 200 ? new URL(res.data.liveShareUrl, 'http://api').searchParams.get('token') : ''
  res = await request('GET', `/sos/${alertId}/live-location`)
  check('owner reads own live location', res.status === 200 && Boolean(res.data.alert), JSON.stringify(res.data).slice(0, 120))
  res = await request('GET', `/sos/${alertId}/live-location`, undefined, '')
  check('share view rejects requests without token', res.status === 401, JSON.stringify(res.data).slice(0, 160))
  res = await request('GET', `/sos/${alertId}/live-location?token=bogus`)
  check('share view rejects bogus token', res.status === 403, JSON.stringify(res.data).slice(0, 160))
  if (shareToken) {
    res = await request('GET', `/sos/${alertId}/live-location?token=${encodeURIComponent(shareToken)}`, undefined, '')
    check('share view returns coordinates for valid token', res.status === 200 && Number.isFinite(res.data.share?.latitude) && Number.isFinite(res.data.share?.longitude), JSON.stringify(res.data).slice(0, 160))
  }

  // 5. Status callback — delivered only after callback
  res = await request('POST', '/sms/status-callback', {
    MessageSid: sid, MessageStatus: 'delivered',
  }, '', { 'x-callback-token': CALLBACK_TOKEN })
  check('status callback accepted', res.status === 200, JSON.stringify(res.data))

  res = await request('GET', `/sos/${alertId}`)
  check('delivered status recorded after callback', res.data.smsLogs[0].status === 'delivered' && Boolean(res.data.smsLogs[0].deliveredAt))
  check('alert summary reflects delivery', res.data.alert.summary.delivered === 1)

  res = await request('POST', '/sms/status-callback', { MessageSid: sid, MessageStatus: 'delivered' }, '', { 'x-callback-token': 'wrong' })
  check('callback rejects invalid token', res.status === 401)

  // 6. Cancellation
  res = await request('POST', `/sos/${alertId}/cancel`)
  check('alert can be cancelled', res.status === 200 && res.data.alert.status === 'cancelled' && Boolean(res.data.alert.cancelledAt))

  res = await request('POST', `/sos/${alertId}/cancel`)
  check('cannot cancel twice', res.status === 400, JSON.stringify(res.data))

  res = await request('POST', '/sos/location-update', { alertId, latitude: 13.1, longitude: 80.3 })
  check('no live updates after cancellation', res.status === 400)

  for (const contact of created) {
    res = await request('DELETE', `/contacts/${contact.id}`)
    check(`contact deletion works (${contact.name})`, res.status === 200)
  }

  // 7. Admin authorization
  res = await request('GET', '/admin/dashboard')
  check('non-admin blocked from admin dashboard', res.status === 403, JSON.stringify(res.data))

  const adminLogin = await signIn(adminEmail, adminPassword)
  check('admin Supabase Auth login succeeds', Boolean(adminLogin.token), adminLogin.error?.message)
  adminToken = adminLogin.token

  res = await request('GET', '/admin/dashboard', undefined, adminToken)
  check('admin dashboard loads stats', res.status === 200 && typeof res.data.stats.totalUsers === 'number')

  res = await request('GET', '/admin/alerts?status=active', undefined, adminToken)
  check('admin alerts search/filter works', res.status === 200 && Array.isArray(res.data.alerts))

  res = await request('GET', `/admin/users?search=${encodeURIComponent(testEmail.split('@')[0])}`, undefined, adminToken)
  check('admin user search works', res.status === 200 && res.data.users.length > 0)
  check('auth internals are never exposed', !JSON.stringify(res.data).includes('authUserId'))

  res = await request('GET', `/admin/alerts/${alertId}`, undefined, adminToken)
  check('admin can view alert details', res.status === 200 && res.data.smsLogs.length >= 2)

  console.log(`\nAll ${passed} checks passed.\n`)
}

main().catch((error) => {
  console.error(`\n✗ ${error.message}\n`)
  process.exit(1)
})
