const { defineModel } = require('../db/supabaseModel');

const Notification = defineModel({
  name: 'Notification',
  table: 'notifications',
  columns: {
    id: 'id',
    userId: 'user_id',
    alertId: 'alert_id',
    type: 'type',
    recipient: 'recipient',
    recipientName: 'recipient_name',
    message: 'message',
    status: 'status',
    deliveryStatus: 'delivery_status',
    providerMessageId: 'provider_message_id',
    provider: 'provider',
    errorMessage: 'error_message',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});

Notification.serializeNotification = (notification) => ({
  id: String(notification.id || notification._id),
  userId: String(notification.userId),
  alertId: notification.alertId ? String(notification.alertId) : null,
  type: notification.type || 'system',
  recipient: notification.recipient || '',
  recipientName: notification.recipientName || '',
  message: notification.message || '',
  status: notification.status || 'pending',
  deliveryStatus: notification.deliveryStatus || 'pending',
  provider: notification.provider || '',
  errorMessage: notification.errorMessage || null,
  createdAt: notification.createdAt,
});

module.exports = Notification;
