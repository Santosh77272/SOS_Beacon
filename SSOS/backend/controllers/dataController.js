const SOSLocation = require('../models/SOSLocation');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');

function pagination(query) {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const page = Math.min(Math.max(Number(query.page) || 1, 1), 100000);
  return { limit, page, skip: (page - 1) * limit };
}

// GET /api/locations/history — only the authenticated user's coordinates.
const locationHistory = asyncHandler(async (req, res) => {
  const { limit, page, skip } = pagination(req.query);
  const filter = { userId: req.user._id };

  const [locations, total] = await Promise.all([
    SOSLocation.find(filter).sort({ capturedAt: -1 }).skip(skip).limit(limit).lean(),
    SOSLocation.countDocuments(filter),
  ]);

  res.json({
    ok: true,
    locations: locations.map(SOSLocation.serializeLocation),
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
  });
});

// GET /api/notifications — only the authenticated user's records.
const listNotifications = asyncHandler(async (req, res) => {
  const { limit, page, skip } = pagination(req.query);
  const filter = { userId: req.user._id };

  const [notifications, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);

  res.json({
    ok: true,
    notifications: notifications.map(Notification.serializeNotification),
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
  });
});

module.exports = { locationHistory, listNotifications };
