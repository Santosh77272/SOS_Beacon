const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

function tooManyRequests(message) {
  return rateLimit({
    windowMs: env.rateLimit.windowMs,
    limit: env.rateLimit.apiMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { ok: false, message },
    handler: (req, res) => res.status(429).json({ ok: false, message }),
  });
}

const apiLimiter = tooManyRequests('Too many requests. Please slow down and try again.');

const sosLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.rateLimit.sosMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, message: 'Too many SOS alerts requested. Please wait a moment.' },
  handler: (req, res) =>
    res.status(429).json({
      ok: false,
      message: 'Too many SOS alerts requested. Please wait a moment.',
    }),
});

module.exports = { apiLimiter, sosLimiter };
