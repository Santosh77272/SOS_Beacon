const supabase = require('../db/supabase');

const COLLECTIONS = [
  'users',
  'emergency_contacts',
  'sos_alerts',
  'sos_locations',
  'notifications',
  'user_profiles',
  'sos_logs',
];

module.exports = { ...supabase, COLLECTIONS };
