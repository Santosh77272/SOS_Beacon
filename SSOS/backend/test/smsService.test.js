const assert = require('node:assert/strict');
const test = require('node:test');
const env = require('../config/env');
const { buildAlertMessage, sendSMS } = require('../services/smsService');

async function withTextBeeFetch(fetchMock, run) {
  const originalFetch = global.fetch;
  const originalProvider = env.smsProvider;
  const originalApiKey = env.textbee.apiKey;
  const originalDeviceId = env.textbee.deviceId;
  const originalBaseUrl = env.textbee.baseUrl;

  env.smsProvider = 'textbee';
  env.textbee.apiKey = 'test-api-key';
  env.textbee.deviceId = 'test-device-id';
  env.textbee.baseUrl = 'https://api.textbee.dev/api/v1/';
  global.fetch = fetchMock;

  try {
    await run();
  } finally {
    global.fetch = originalFetch;
    env.smsProvider = originalProvider;
    env.textbee.apiKey = originalApiKey;
    env.textbee.deviceId = originalDeviceId;
    env.textbee.baseUrl = originalBaseUrl;
  }
}

test('SOS SMS includes the captured coordinates, accuracy, map and live links', () => {
  const message = buildAlertMessage({
    userName: 'Test User',
    latitude: 12.971599,
    longitude: 77.594566,
    accuracy: 8,
    mapLink: 'https://www.google.com/maps?q=12.971599,77.594566',
    liveShareUrl: 'https://sos.example/tracking/alert-id?token=share-token',
  });

  assert.match(message, /Latitude: 12\.971599/);
  assert.match(message, /Longitude: 77\.594566/);
  assert.match(message, /GPS Accuracy: 8 metres/);
  assert.match(message, /https:\/\/www\.google\.com\/maps\?q=12\.971599,77\.594566/);
  assert.match(message, /https:\/\/sos\.example\/tracking\/alert-id\?token=share-token/);
});

test('TextBee request matches its API and accepts a confirmed batch', async () => {
  await withTextBeeFetch(async (url, options) => {
    assert.equal(url, 'https://api.textbee.dev/api/v1/gateway/send-sms');
    assert.equal(options.headers['x-api-key'], 'test-api-key');
    assert.deepEqual(JSON.parse(options.body), {
      recipients: ['+15551234567'],
      message: 'Test SOS message',
      deviceId: 'test-device-id',
    });

    return new Response(
      JSON.stringify({
        data: {
          success: true,
          message: 'SMS added to queue for processing',
          smsBatchId: 'batch-123',
          recipientCount: 1,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }, async () => {
    const result = await sendSMS({ to: '+15551234567', body: 'Test SOS message' });
    assert.equal(result.status, 'queued');
    assert.equal(result.sid, 'batch-123');
    assert.equal(result.provider, 'textbee');
  });
});

test('TextBee rejection in a successful HTTP response is not reported as queued', async () => {
  await withTextBeeFetch(async () => new Response(
    JSON.stringify({ success: false, error: 'No enabled device found.' }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  ), async () => {
    const result = await sendSMS({ to: '+15551234567', body: 'Test SOS message' });
    assert.equal(result.status, 'failed');
    assert.match(result.error, /No enabled device found/);
  });
});
