const { defineModel } = require('../db/supabaseModel');

const SMSLog = defineModel({
  name: 'SMSLog',
  table: 'sos_logs',
  columns: {
    id: 'id',
    userId: 'user_id',
    alertId: 'alert_id',
    action: 'action',
    details: 'details',
    contactId: 'contact_id',
    recipient: 'recipient',
    recipientName: 'recipient_name',
    twilioMessageSid: 'twilio_message_sid',
    provider: 'provider',
    type: 'type',
    status: 'status',
    errorMessage: 'error_message',
    sentAt: 'sent_at',
    deliveredAt: 'delivered_at',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});

function serializeLog(log) {
  return {
    id: String(log.id || log._id),
    userId: log.userId ? String(log.userId) : null,
    alertId: log.alertId ? String(log.alertId) : null,
    action: log.action || 'sms',
    recipient: log.recipient,
    recipientName: log.recipientName,
    twilioMessageSid: log.twilioMessageSid,
    provider: log.provider,
    type: log.type,
    status: log.status,
    errorMessage: log.errorMessage,
    sentAt: log.sentAt,
    deliveredAt: log.deliveredAt,
  };
}

SMSLog.serializeLog = serializeLog;
module.exports = SMSLog;
