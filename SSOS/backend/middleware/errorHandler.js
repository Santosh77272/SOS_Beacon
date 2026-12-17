const ApiError = require('../utils/ApiError');
const env = require('../config/env');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong. Please try again.';

  if (err.code === '23505') {
    statusCode = 409;
    const field = String(err.constraint || '').replace(/_key$|_unique$/g, '').split('_').pop() || 'field';
    message = `This ${field.replace(/([A-Z])/g, ' $1').toLowerCase()} is already in use.`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired session. Please log in again.';
  }

  if (statusCode >= 500) console.error('[error]', err);

  res.status(statusCode).json({
    ok: false,
    message,
    details: err.details || undefined,
    ...(env.nodeEnv === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
}

module.exports = { notFound, errorHandler };
