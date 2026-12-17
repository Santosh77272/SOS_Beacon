const crypto = require('crypto');
const env = require('../config/env');

/**
 * SMS abstraction layer.
 *
 * IMPORTANT: A provider "accepted" status (queued/sent) is NOT delivery.
 * Delivery is only recorded when a status callback reports "delivered".
 */

let twilioClient = null;

function getTwilioClient() {
  if (!twilioClient) {
    const twilio = require('twilio');
    const { accountSid, authToken } = env.twilio;
    if (!accountSid || !authToken) {
      throw new Error('Twilio credentials are not configured.');
    }
    twilioClient = twilio(accountSid, authToken);
  }
  return twilioClient;
}

function callbackUrl() {
  const token = encodeURIComponent(env.statusCallbackToken);
  return `${env.appUrl}/api/sms/status-callback${token ? `?token=${token}` : ''}`;
}

function buildAlertMessage({ userName, latitude, longitude, accuracy, mapLink, liveShareUrl }) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  const acc = Number(accuracy);
  const latText = Number.isFinite(lat) ? lat.toFixed(6) : String(latitude);
  const lngText = Number.isFinite(lng) ? lng.toFixed(6) : String(longitude);
  // A GPS fix is never 0 m accurate. Treat 0 / missing / invalid values as
  // unknown so the SMS never reads "GPS Accuracy: 0 metres".
  const hasAccuracy = Number.isFinite(acc) && acc > 0;
  const accText = hasAccuracy ? `${Math.round(acc)} metres` : 'Unknown';
  const name = String(userName || 'SOS Beacon user').trim();

  return [
    'SOS EMERGENCY ALERT!',
    '',
    'Emergency assistance is required.',
    '',
    `User: ${name}`,
    '',
    'Current Location:',
    `Latitude: ${latText}`,
    `Longitude: ${lngText}`,
    '',
    `GPS Accuracy: ${accText}`,
    '',
    'Track Location on Google Maps:',
    mapLink,
    ...(liveShareUrl ? ['', 'Live location updates:', liveShareUrl] : []),
    '',
    'Please contact the user immediately.',
  ].join('\n');
}

function buildCancellationMessage({ mapLink }) {
  return [
    'SOS ALERT CANCELLED',
    '',
    'The previously sent emergency alert has been cancelled by the user. No action is required.',
    '',
    `Previous location: ${mapLink}`,
  ].join('\n');
}

function mockSend({ to, body, type }) {
  const sid = `MOCK${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  console.log('\n================ MOCK SMS ================');
  console.log(`To      : ${to}`);
  console.log(`Type    : ${type}`);
  console.log(`SID     : ${sid}`);
  console.log(body);
  console.log('==========================================\n');

  // Simulated failure for addresses ending in 0000 (testing SMS failure handling).
  if (to.replace(/\D/g, '').endsWith('0000')) {
    return {
      sid: null,
      status: 'failed',
      provider: 'mock',
      error: 'Simulated provider failure (mock number ending in 0000).',
    };
  }

  return { sid, status: 'sent', provider: 'mock', error: null };
}

async function twilioSend({ to, body }) {
  const client = getTwilioClient();
  const payload = {
    to,
    body,
    statusCallback: callbackUrl(),
  };

  if (env.twilio.messagingServiceSid) {
    payload.messagingServiceSid = env.twilio.messagingServiceSid;
  } else if (env.twilio.phoneNumber) {
    payload.from = env.twilio.phoneNumber;
  } else {
    throw new Error('Configure TWILIO_PHONE_NUMBER or TWILIO_MESSAGING_SERVICE_SID.');
  }

  const message = await client.messages.create(payload);
  return {
    sid: message.sid,
    status: message.status || 'queued',
    provider: 'twilio',
    error: null,
  };
}

async function textbeeSend({ to, body }) {
  if (!env.textbee.apiKey) {
    throw new Error('TEXTBEE_API_KEY is not configured.');
  }

  const payload = {
    recipients: [to],
    message: body,
  };
  if (env.textbee.deviceId) payload.deviceId = env.textbee.deviceId;

  const baseUrl = env.textbee.baseUrl.replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/gateway/send-sms`, {
    method: 'POST',
    headers: {
      'x-api-key': env.textbee.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();
  let data = {};
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      if (response.ok) {
        throw new Error('TextBee returned an invalid response instead of JSON.');
      }
    }
  }

  const result = data?.data && typeof data.data === 'object' ? data.data : data;
  const errorDetail =
    result?.message || result?.error || data?.message || data?.error || response.statusText;
  if (!response.ok || data?.success === false || result?.success === false) {
    const detail =
      errorDetail || `HTTP ${response.status}`;
    throw new Error(`TextBee ${response.status}: ${detail}`);
  }

  if (result?.success !== true || !result.smsBatchId) {
    throw new Error('TextBee did not confirm that the SMS was added to its sending queue.');
  }

  return {
    // TextBee returns a batch id. Each call here sends to a single recipient,
    // so it serves as the message identifier for our logs.
    sid: result.smsBatchId,
    // A 200 means TextBee accepted and queued the message. Delivery is only
    // confirmed by a provider callback, so never report it as delivered here.
    status: 'queued',
    provider: 'textbee',
    error: null,
  };
}

async function sendSMS({ to, body, type = 'alert' }) {
  try {
    if (env.smsProvider === 'twilio') {
      return await twilioSend({ to, body });
    }
    if (env.smsProvider === 'textbee') {
      return await textbeeSend({ to, body });
    }
    return mockSend({ to, body, type });
  } catch (error) {
    console.error('[sms] send failed:', error.message);
    return {
      sid: null,
      status: 'failed',
      provider: env.smsProvider,
      error: error.message || 'SMS provider error.',
    };
  }
}

function isConfigured() {
  if (env.smsProvider === 'mock') return true;
  if (env.smsProvider === 'textbee') return Boolean(env.textbee.apiKey);
  return Boolean(
    env.twilio.accountSid &&
      env.twilio.authToken &&
      (env.twilio.phoneNumber || env.twilio.messagingServiceSid),
  );
}

module.exports = {
  sendSMS,
  isConfigured,
  buildAlertMessage,
  buildCancellationMessage,
  callbackUrl,
  provider: () => env.smsProvider,
};
