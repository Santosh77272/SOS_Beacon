const SMSLog = require('../models/SMSLog');

// Records a non-SMS activity event in the soslogs collection.
async function logActivity(userId, action, details = '', alertId = null) {
  try {
    const doc = await SMSLog.create({
      userId,
      alertId,
      action,
      details,
      type: 'system',
      status: 'logged',
      provider: 'system',
      recipient: '',
    });
    console.log(`[db] soslog inserted: ${doc._id} (${action}) user=${userId}`);
    return doc;
  } catch (error) {
    console.error('[db] activity log insert failed:', error.message);
    return null;
  }
}

module.exports = { logActivity };
