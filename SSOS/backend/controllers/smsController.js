const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const env = require('../config/env');
const { getPublicClient } = require('../db/supabase');

const STATUS_MAP = {
  queued: 'queued',
  accepted: 'queued',
  sending: 'queued',
  sent: 'sent',
  delivered: 'delivered',
  failed: 'failed',
  undelivered: 'undelivered',
};

function isAuthorized(req) {
  if (!env.statusCallbackToken) return false;
  const supplied = req.headers['x-callback-token'] || req.query.token || req.body?.token;
  return String(supplied || '') === env.statusCallbackToken;
}

const statusCallback = asyncHandler(async (req, res) => {
  if (!isAuthorized(req)) throw ApiError.unauthorized('Invalid status callback token.');

  const sid = req.body.MessageSid || req.body.messageSid || req.body.sid;
  const rawStatus = String(req.body.MessageStatus || req.body.SmsStatus || req.body.status || '').toLowerCase();
  const status = STATUS_MAP[rawStatus];

  if (!sid) throw ApiError.badRequest('Missing MessageSid.');
  if (!status) return res.json({ ok: true, message: 'Status ignored (unrecognized).' });

  const { data, error } = await getPublicClient().rpc('update_sms_status', {
    p_callback_token: env.statusCallbackToken,
    p_sid: sid,
    p_status: status,
    p_error_message: req.body.ErrorMessage || `Provider status: ${rawStatus}`,
  });
  if (error?.code === '42501') throw ApiError.unauthorized('Invalid status callback token.');
  if (error) throw error;

  if (data?.result === 'unknown') {
    console.warn(`[sms] callback for unknown message SID: ${sid}`);
    return res.json({ ok: true, message: 'Unknown message SID.' });
  }

  res.json({ ok: true, message: 'Status updated.' });
});

module.exports = { statusCallback };
