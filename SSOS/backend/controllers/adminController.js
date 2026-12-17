const User = require('../models/User');
const SOSAlert = require('../models/SOSAlert');
const SMSLog = require('../models/SMSLog');
const EmergencyContact = require('../models/EmergencyContact');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { serializeAlert } = require('../models/SOSAlert');
const { serializeLog } = require('../models/SMSLog');
const db = require('../db/supabase');

const dashboard = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalAlerts,
    activeEmergencies,
    submittedSms,
    deliveredSms,
    failedSms,
    recentAlerts,
    alertsByDay,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    SOSAlert.countDocuments(),
    SOSAlert.countDocuments({ status: { $in: ['pending', 'active'] } }),
    SMSLog.countDocuments({ status: { $in: ['queued', 'sent', 'delivered'] } }),
    SMSLog.countDocuments({ status: 'delivered' }),
    SMSLog.countDocuments({ status: { $in: ['failed', 'undelivered'] } }),
    SOSAlert.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('userId', 'name email'),
    db.getClient().rpc('alerts_by_day').then(({ data, error }) => {
      if (error) throw error;
      return data;
    }),
  ]);

  res.json({
    ok: true,
    stats: {
      totalUsers,
      totalAlerts,
      activeEmergencies,
      submittedSms,
      deliveredSms,
      failedSms,
    },
    chart: alertsByDay.map((item) => ({ date: item.date, count: item.count })),
    recentAlerts: recentAlerts.map((alert) =>
      serializeAlert(alert, { includeUser: true }),
    ),
  });
});

const listAlerts = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const query = {};

  if (req.query.status && ['pending', 'active', 'cancelled', 'resolved'].includes(req.query.status)) {
    query.status = req.query.status;
  }
  if (req.query.search) {
    const term = String(req.query.search).trim();
    const users = await User.find({
      $or: [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
      ],
    }).select('_id');
    query.$or = [
      { userId: { $in: users.map((u) => u._id) } },
      { mapLink: { $regex: term, $options: 'i' } },
    ];
  }

  const [alerts, total] = await Promise.all([
    SOSAlert.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('userId', 'name email'),
    SOSAlert.countDocuments(query),
  ]);

  res.json({
    ok: true,
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    alerts: alerts.map((a) => serializeAlert(a, { includeUser: true })),
  });
});

const getAlert = asyncHandler(async (req, res) => {
  const alert = await SOSAlert.findById(req.params.id).populate('userId', 'name email phone');
  if (!alert) throw ApiError.notFound('Alert not found.');

  const logs = await SMSLog.find({ alertId: alert._id }).sort({ sentAt: 1 });
  res.json({
    ok: true,
    alert: serializeAlert(alert, { includeUser: true }),
    smsLogs: logs.map(serializeLog),
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const query = {};

  if (req.query.role && ['user', 'admin'].includes(req.query.role)) query.role = req.query.role;
  if (req.query.search) {
    const term = String(req.query.search).trim();
    query.$or = [
      { name: { $regex: term, $options: 'i' } },
      { email: { $regex: term, $options: 'i' } },
      { phone: { $regex: term, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(query),
  ]);

  const enriched = await Promise.all(
    users.map(async (user) => {
      const [contactCount, alertCount] = await Promise.all([
        EmergencyContact.countDocuments({ userId: user._id }),
        SOSAlert.countDocuments({ userId: user._id }),
      ]);
      return { ...user.toSafeObject(), contactCount, alertCount };
    }),
  );

  res.json({
    ok: true,
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    users: enriched,
  });
});

module.exports = { dashboard, listAlerts, getAlert, listUsers };
