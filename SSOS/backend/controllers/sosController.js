const EmergencyContact = require('../models/EmergencyContact');
const SOSAlert = require('../models/SOSAlert');
const SMSLog = require('../models/SMSLog');
const SOSLocation = require('../models/SOSLocation');
const Notification = require('../models/Notification');
const smsService = require('../services/smsService');
const {
  generateShareToken,
  broadcastOwnerUpdate,
  broadcastShareUpdate,
  broadcastOwnerCanceled,
  leaveShareRoom,
} = require('../services/socketService');
const { logActivity } = require('../utils/activity');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validate, rules } = require('../utils/validation');
const { serializeAlert } = require('../models/SOSAlert');
const { serializeLog } = require('../models/SMSLog');
const env = require('../config/env');
const { getPublicClient } = require('../db/supabase');

const MAX_AUTO_SEND_ACCURACY_METERS = 30;

function buildMapLink(latitude, longitude) {
  return `https://www.google.com/maps?q=${Number(latitude).toFixed(6)},${Number(longitude).toFixed(6)}`;
}

// A real GPS fix is never 0 m accurate. Ignore 0 / missing / invalid values so
// they are neither stored nor printed as "GPS Accuracy: 0 metres" in the SMS.
function normalizeAccuracy(value) {
  const acc = Number(value);
  return Number.isFinite(acc) && acc > 0 ? acc : null;
}

function maskPhone(phone) {
  if (!phone || phone.length < 6) return phone;
  return `${phone.slice(0, 3)}${'*'.repeat(Math.max(phone.length - 6, 2))}${phone.slice(-3)}`;
}

const createAlert = asyncHandler(async (req, res) => {
  const data = validate(
    {
      latitude: [rules.required(), rules.number(-90, 90), rules.latitude()],
      longitude: [rules.required(), rules.number(-180, 180), rules.longitude()],
      accuracy: [rules.required(), rules.number(1, 1000000)],
      capturedAt: [rules.required(), rules.timestamp(120000)],
      trigger: [rules.oneOf(['manual', 'shake'])],
      allowLowAccuracy: [rules.boolean()],
    },
    req.body,
  );

  const latitude = Number(data.latitude);
  const longitude = Number(data.longitude);
  const accuracy = normalizeAccuracy(data.accuracy);
  if (accuracy === null) {
    throw ApiError.badRequest('A valid GPS accuracy reading is required before sending SOS.');
  }
  if (accuracy > MAX_AUTO_SEND_ACCURACY_METERS && data.allowLowAccuracy !== true) {
    throw ApiError.badRequest(
      'GPS accuracy is too low for automatic sending. Retry GPS or explicitly confirm the approximate location.',
    );
  }
  const mapLink = buildMapLink(latitude, longitude);

  const cutoff = new Date(Date.now() - env.sos.duplicateWindowSeconds * 1000);
  const duplicate = await SOSAlert.findOne({
    userId: req.user._id,
    status: { $in: ['pending', 'active'] },
    createdAt: { $gte: cutoff },
  }).sort({ createdAt: -1 });

  if (duplicate) {
    throw ApiError.conflict(
      'An active SOS alert was just created. Please wait before sending another.',
    );
  }

  // Every saved contact with recorded consent receives the alert. No OTP or
  // extra verification step is required.
  const contacts = await EmergencyContact.find({
    userId: req.user._id,
    consent: true,
  }).sort({ isPrimary: -1 });

  if (!contacts.length) {
    throw ApiError.conflict(
      'No emergency contacts are available. Add a contact before sending an SOS.',
    );
  }

  const alert = await SOSAlert.create({
    userId: req.user._id,
    latitude,
    longitude,
    accuracy,
    mapLink,
    status: 'active',
    trigger: data.trigger || 'manual',
    liveSharing: true,
    notifiedContacts: contacts.length,
    notifiedContactIds: contacts.map((c) => c._id),
    // The owner can see this alert's live feed right away; trusted contacts
    // use the public tracking link minted here.
    liveShareToken: generateShareToken(),
    shareLabel: 'SOS Beacon user',
  });
  console.log(`[db] emergencyalert inserted: ${alert._id} user=${req.user._id} coords=${latitude},${longitude}`);

  const message = smsService.buildAlertMessage({
    userName: 'SOS Beacon user',
    latitude,
    longitude,
    accuracy,
    mapLink,
    liveShareUrl: env.nodeEnv === 'production' ? serializeAlert(alert).liveShareUrl : null,
  });
  const perContactResults = await Promise.all(
    contacts.map(async (contact) => {
      const result = await smsService.sendSMS({ to: contact.phone, body: message, type: 'alert' });
      const status =
        result.status === 'failed' ? 'failed' : result.status === 'queued' ? 'queued' : 'sent';

      const log = await SMSLog.create({
        userId: req.user._id,
        alertId: alert._id,
        contactId: contact._id,
        recipient: contact.phone,
        recipientName: contact.name,
        twilioMessageSid: result.sid,
        provider: result.provider,
        type: 'alert',
        status,
        errorMessage: result.error,
        sentAt: new Date(),
      });

      console.log(`[db] soslog(sms) inserted: ${log._id} alert=${alert._id} status=${status}`);

      return {
        notificationDoc: {
          userId: req.user._id,
          alertId: alert._id,
          type: 'sos_alert',
          recipient: contact.phone,
          recipientName: contact.name,
          message,
          status,
          deliveryStatus: 'pending',
          providerMessageId: result.sid,
          provider: result.provider,
          errorMessage: result.error,
        },
        notification: {
          contactId: contact._id.toString(),
          name: contact.name,
          phone: maskPhone(contact.phone),
          status,
          messageSid: result.sid,
          error: result.error,
        },
      };
    }),
  );
  const notifications = perContactResults.map((item) => item.notification);
  const notificationDocs = perContactResults.map((item) => item.notificationDoc);

  const logs = await SMSLog.find({ alertId: alert._id });
  alert.summary = {
    submitted: logs.filter((l) => ['queued', 'sent', 'delivered'].includes(l.status)).length,
    failed: logs.filter((l) => l.status === 'failed' || l.status === 'undelivered').length,
    delivered: logs.filter((l) => l.status === 'delivered').length,
  };
  alert.smsSubmissionStatus =
    alert.summary.failed === 0 ? 'submitted' : alert.summary.submitted > 0 ? 'partial' : 'failed';
  alert.smsDeliveryStatus = 'pending';
  await alert.save();

  // Persist the exact coordinates used for this alert and one notification
  // record per recipient. These are persisted writes, not UI-only state.
  const location = await SOSLocation.create({
    userId: req.user._id,
    alertId: alert._id,
    latitude,
    longitude,
    accuracy,
    mapLink,
    capturedAt: data.capturedAt ? new Date(data.capturedAt) : new Date(),
    source: 'sos_alert',
  });
  console.log(`[db] soslocation inserted: ${location._id} alert=${alert._id}`);

  const savedNotifications = await Notification.insertMany(notificationDocs);
  console.log(
    `[db] notifications inserted: ${savedNotifications.map((n) => n._id).join(', ')} alert=${alert._id}`,
  );
  await logActivity(req.user._id, 'sos_alert', `SOS sent to ${contacts.length} contact(s)`, alert._id);

  res.status(201).json({
    ok: true,
    message:
      alert.summary.failed === 0
        ? 'Emergency alerts were submitted to the SMS provider. Delivery is confirmed only by provider callbacks.'
        : 'Some alerts could not be submitted. Review the per-contact status below.',
    alert: serializeAlert(alert),
    summary: alert.summary,
    notifications,
    provider: smsService.provider(),
    smsConfigured: smsService.isConfigured(),
    allFailed: alert.summary.submitted === 0,
    countdownSeconds: env.sos.countdownSeconds,
    locationUpdateIntervalMs: env.sos.locationUpdateIntervalMs,
  });
});

const history = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const skip = (page - 1) * limit;

  const [alerts, total] = await Promise.all([
    SOSAlert.find({ userId: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    SOSAlert.countDocuments({ userId: req.user._id }),
  ]);

  res.json({
    ok: true,
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    alerts: alerts.map((a) => serializeAlert(a)),
  });
});

const getAlert = asyncHandler(async (req, res) => {
  const alert = await SOSAlert.findOne({ _id: req.params.id, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');

  const logs = await SMSLog.find({ alertId: alert._id }).sort({ sentAt: 1 });
  res.json({
    ok: true,
    alert: serializeAlert(alert),
    smsLogs: logs.map(serializeLog),
  });
});

const cancelAlert = asyncHandler(async (req, res) => {
  const alert = await SOSAlert.findOne({ _id: req.params.id, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');
  if (!['pending', 'active'].includes(alert.status)) {
    throw ApiError.badRequest('This alert is no longer active and cannot be cancelled.');
  }

  alert.status = 'cancelled';
  alert.cancelledAt = new Date();
  alert.liveSharing = false;
  await alert.save();

  const contacts = await EmergencyContact.find({
    userId: req.user._id,
    consent: true,
  });
  const message = smsService.buildCancellationMessage({ mapLink: alert.mapLink });
  const cancellationNotifications = [];

  for (const contact of contacts) {
    const result = await smsService.sendSMS({
      to: contact.phone,
      body: message,
      type: 'cancellation',
    });
    const status = result.status === 'failed' ? 'failed' : result.status === 'queued' ? 'queued' : 'sent';
    const log = await SMSLog.create({
      userId: req.user._id,
      alertId: alert._id,
      contactId: contact._id,
      recipient: contact.phone,
      recipientName: contact.name,
      twilioMessageSid: result.sid,
      provider: result.provider,
      type: 'cancellation',
      status,
      errorMessage: result.error,
      sentAt: new Date(),
    });
    console.log(`[db] soslog(cancel) inserted: ${log._id} alert=${alert._id}`);
    cancellationNotifications.push({
      userId: req.user._id,
      alertId: alert._id,
      type: 'cancellation',
      recipient: contact.phone,
      recipientName: contact.name,
      message,
      status,
      deliveryStatus: 'pending',
      providerMessageId: result.sid,
      provider: result.provider,
      errorMessage: result.error,
    });
  }
  if (cancellationNotifications.length) {
    const saved = await Notification.insertMany(cancellationNotifications);
    console.log(`[db] cancellation notifications inserted: ${saved.map((n) => n._id).join(', ')}`);
  }
  alert.smsSubmissionStatus = cancellationNotifications.every((n) => n.status === 'failed') ? 'failed' : 'submitted';
  await alert.save();
  await logActivity(req.user._id, 'sos_cancel', 'SOS alert cancelled', alert._id);

  // End the live session: notify the owner's open tabs, then revoke the share.
  broadcastOwnerCanceled(alert);
  leaveShareRoom(alert);

  res.json({
    ok: true,
    message:
      'Alert cancelled. A follow-up message was submitted to your contacts. Previously sent SMS messages cannot be recalled.',
    alert: serializeAlert(alert),
  });
});

const updateLocation = asyncHandler(async (req, res) => {
  const data = validate(
    {
      alertId: [rules.required(), rules.objectId()],
      latitude: [rules.required(), rules.number(-90, 90), rules.latitude()],
      longitude: [rules.required(), rules.number(-180, 180), rules.longitude()],
      accuracy: [rules.required(), rules.number(1, 1000000)],
      capturedAt: [rules.required(), rules.timestamp(120000)],
    },
    req.body,
  );

  const alert = await SOSAlert.findOne({ _id: data.alertId, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');
  if (alert.status !== 'active') {
    throw ApiError.badRequest('Live location is only available while the alert is active.');
  }
  if (!alert.liveSharing) {
    throw ApiError.badRequest('Live location sharing is paused for this alert.');
  }

  const latitude = Number(data.latitude);
  const longitude = Number(data.longitude);
  alert.locationUpdates.push({
    latitude,
    longitude,
    accuracy: normalizeAccuracy(data.accuracy),
    recordedAt: new Date(),
  });
  if (alert.locationUpdates.length > 500) alert.locationUpdates.shift();

  alert.latitude = latitude;
  alert.longitude = longitude;
  alert.mapLink = buildMapLink(latitude, longitude);
  await alert.save();

  // Push the fresh position to the owner's browser and to any public
  // tracking-share tabs.
  broadcastOwnerUpdate(alert);
  broadcastShareUpdate(alert);

  // Live sharing is explicitly enabled by the user and only happens while an
  // alert is active — no background/continuous collection.
  const liveLocation = await SOSLocation.create({
    userId: req.user._id,
    alertId: alert._id,
    latitude,
    longitude,
    accuracy: normalizeAccuracy(data.accuracy),
    mapLink: alert.mapLink,
    capturedAt: data.capturedAt ? new Date(data.capturedAt) : new Date(),
    source: 'live_sharing',
  });
  console.log(`[db] soslocation(live) inserted: ${liveLocation._id} alert=${alert._id}`);

  res.json({
    ok: true,
    message: 'Location update recorded.',
    alert: serializeAlert(alert),
  });
});

const setLiveSharing = asyncHandler(async (req, res) => {
  const data = validate(
    {
      alertId: [rules.required(), rules.objectId()],
      enabled: [rules.boolean()],
    },
    req.body,
  );

  const alert = await SOSAlert.findOne({ _id: data.alertId, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');
  if (alert.status !== 'active') {
    throw ApiError.badRequest('Live sharing can only be changed during an active alert.');
  }

  alert.liveSharing = data.enabled === true;
  await alert.save();
  broadcastOwnerUpdate(alert);

  res.json({
    ok: true,
    message: alert.liveSharing ? 'Live location sharing enabled.' : 'Live location sharing paused.',
    alert: serializeAlert(alert),
  });
});

// PUBLIC endpoint (no auth) for trusted contacts following the share link.
// The unguessable liveShareToken is the credential; the alert must be active.
const getLiveLocationShare = asyncHandler(async (req, res) => {
  const token = req.query.token;
  if (!token) throw ApiError.unauthorized('Please log in to view an alert.');

  const { data, error } = await getPublicClient().rpc('get_public_shared_alert', {
    p_token: String(token),
  });
  if (error) throw error;
  const row = data?.[0];
  if (!row || row.id !== req.params.id) {
    throw ApiError.forbidden('This live tracking link is no longer available.');
  }

  const updates = (row.location_updates || []).slice(-30);
  return res.json({
    ok: true,
    share: {
      alertId: row.id,
      user: { name: row.share_label || '' },
      latitude: row.latitude,
      longitude: row.longitude,
      accuracy: row.accuracy != null ? row.accuracy : null,
      mapLink: row.map_link,
      capturedAt: updates.length
        ? new Date(updates[updates.length - 1].recordedAt).toISOString()
        : new Date().toISOString(),
      locationUpdates: updates,
    },
  });
});

// Owner-only: requires a verified Supabase session and ownership.
const getLiveLocationOwner = asyncHandler(async (req, res) => {
  const alert = await SOSAlert.findOne({ _id: req.params.id, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');
  const logs = await SMSLog.find({ alertId: alert._id }).sort({ sentAt: 1 });
  res.json({
    ok: true,
    alert: serializeAlert(alert),
    smsLogs: logs.map(serializeLog),
  });
});

// Owner-only: returns the public share URL minted when the alert was created.
const getLiveLink = asyncHandler(async (req, res) => {
  const alert = await SOSAlert.findOne({ _id: req.params.id, userId: req.user._id });
  if (!alert) throw ApiError.notFound('Alert not found.');
  if (alert.status === 'resolved' || !alert.liveShareToken) {
    throw ApiError.badRequest('This alert does not have a live tracking link.');
  }
  if (alert.status === 'cancelled') {
    throw ApiError.badRequest('Live tracking is no longer available: this alert was cancelled.');
  }
  res.json({
    ok: true,
    alert: serializeAlert(alert),
    liveShareUrl: `${env.appUrl}/tracking/${alert.id}?token=${alert.liveShareToken}`,
  });
});

module.exports = {
  createAlert,
  history,
  getAlert,
  getLiveLocationShare,
  getLiveLocationOwner,
  getLiveLink,
  cancelAlert,
  updateLocation,
  setLiveSharing,
  buildMapLink,
};
