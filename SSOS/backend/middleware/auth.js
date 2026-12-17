const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const { createSupabaseClient, runWithClient } = require('../db/supabase');

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Please log in to continue.');
  }

  const client = createSupabaseClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }

  const user = await runWithClient(client, () => User.findOne({ authUserId: data.user.id }));
  if (!user) throw ApiError.unauthorized('Your account is not available.');
  if (user.status !== 'active') {
    throw ApiError.unauthorized('This account is not active. Please contact support.');
  }
  req.user = user;
  req.authUser = data.user;
  return runWithClient(client, () => next());
});

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden('This area is restricted to administrators.'));
  }
  return next();
};

module.exports = { protect, authorize };
