const { defineModel } = require('../db/supabaseModel');

const SOSLocation = defineModel({
  name: 'SOSLocation',
  table: 'sos_locations',
  columns: {
    id: 'id',
    userId: 'user_id',
    alertId: 'alert_id',
    latitude: 'latitude',
    longitude: 'longitude',
    accuracy: 'accuracy',
    mapLink: 'map_link',
    capturedAt: 'captured_at',
    source: 'source',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});

SOSLocation.serializeLocation = (location) => ({
  id: String(location.id || location._id),
  userId: String(location.userId),
  alertId: location.alertId ? String(location.alertId) : null,
  latitude: location.latitude,
  longitude: location.longitude,
  accuracy: location.accuracy,
  mapLink: location.mapLink,
  capturedAt: location.capturedAt,
  source: location.source,
  createdAt: location.createdAt,
});

module.exports = SOSLocation;
