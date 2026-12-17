require('dotenv').config();

const toList = (value, fallback) =>
  (value || fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
  supabaseDbUrl: process.env.SUPABASE_DB_URL || '',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/sos_beacon',
  mongoDbName: process.env.MONGO_DB_NAME || 'sos_beacon',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  appUrl: process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`,
  allowedOrigins: toList(
    process.env.ALLOWED_ORIGINS,
    process.env.CLIENT_URL || 'http://localhost:5173',
  ),
  smsProvider: (process.env.SMS_PROVIDER || 'mock').toLowerCase().trim(),
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
    messagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID || '',
  },
  textbee: {
    apiKey: process.env.TEXTBEE_API_KEY || '',
    // Optional: leave empty to use the default device on the TextBee account.
    deviceId: process.env.TEXTBEE_DEVICE_ID || '',
    baseUrl: process.env.TEXTBEE_API_BASE_URL || 'https://api.textbee.dev/api/v1',
  },
  statusCallbackToken: process.env.STATUS_CALLBACK_TOKEN || '',
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    apiMax: Number(process.env.RATE_LIMIT_API_MAX || 300),
    sosMax: Number(process.env.RATE_LIMIT_SOS_MAX || 10),
  },
  sos: {
    duplicateWindowSeconds: Number(process.env.SOS_DUPLICATE_WINDOW_SECONDS || 45),
    countdownSeconds: Number(process.env.SOS_COUNTDOWN_SECONDS || 8),
    locationUpdateIntervalMs: Number(process.env.LOCATION_UPDATE_INTERVAL_MS || 20000),
  },
};

module.exports = env;
