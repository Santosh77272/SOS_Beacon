const env = require('../config/env');
const { defineModel } = require('../db/supabaseModel');

const SOSAlert = defineModel({
  name: 'SOSAlert',
  table: 'sos_alerts',
  columns: {
    id: 'id',
    userId: 'user_id',
    latitude: 'latitude',
    longitude: 'longitude',
    accuracy: 'accuracy',
    mapLink: 'map_link',
    status: 'status',
    trigger: 'trigger',
    cancelledAt: 'cancelled_at',
    resolvedAt: 'resolved_at',
    locationUpdates: 'location_updates',
    liveSharing: 'live_sharing',
    notifiedContacts: 'notified_contacts',
    notifiedContactIds: 'notified_contact_ids',
    smsSubmissionStatus: 'sms_submission_status',
    smsDeliveryStatus: 'sms_delivery_status',
    summary: 'summary',
    liveShareToken: 'live_share_token',
    shareLabel: 'share_label',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  jsonFields: ['locationUpdates', 'summary'],
});

function serializeAlert(alert, options = {}) {
  const { includeUser = false } = options;
  const legacy = alert.currentLocation || {};
  const id = String(alert.id || alert._id);
  const base = {
    id,
    latitude: alert.latitude ?? legacy.latitude ?? null,
    longitude: alert.longitude ?? legacy.longitude ?? null,
    accuracy: alert.accuracy ?? legacy.accuracy ?? null,
    mapLink: alert.mapLink || legacy.googleMapsUrl || '',
    status: alert.status,
    trigger: alert.trigger,
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
    cancelledAt: alert.cancelledAt,
    resolvedAt: alert.resolvedAt,
    notifiedContacts: alert.notifiedContacts,
    notifiedContactIds: (alert.notifiedContactIds || []).map((contactId) => String(contactId)),
    smsSubmissionStatus: alert.smsSubmissionStatus || 'pending',
    smsDeliveryStatus: alert.smsDeliveryStatus || 'pending',
    liveSharing: Boolean(alert.liveSharing),
    summary: alert.summary,
    locationUpdates: alert.locationUpdates || [],
    liveShareUrl:
      alert.liveShareToken && alert.status !== 'resolved'
        ? `${env.clientUrl}/tracking/${id}?token=${encodeURIComponent(alert.liveShareToken)}`
        : null,
  };
  if (includeUser && alert.userId) {
    const user = alert.userId;
    base.user = {
      id: String(user.id || user._id || user),
      name: user.name || 'Unknown',
      email: user.email || '',
    };
  }
  return base;
}

SOSAlert.serializeAlert = serializeAlert;

module.exports = SOSAlert;
