const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { connectDB, requireDB, isConnected, COLLECTIONS } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const smsService = require('./services/smsService');
const { connectSockets, isAllowedOrigin } = require('./services/socketService');

const authRoutes = require('./routes/authRoutes');
const contactRoutes = require('./routes/contactRoutes');
const sosRoutes = require('./routes/sosRoutes');
const smsRoutes = require('./routes/smsRoutes');
const adminRoutes = require('./routes/adminRoutes');
const userRoutes = require('./routes/userRoutes');
const dataRoutes = require('./routes/dataRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5000);

// Local / private-network origins live in ./services/socketService so the
// Socket.IO server accepts exactly the same origins as the REST API.

app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // No Origin header (curl, same-origin, server-to-server) -> always allowed.
      if (!origin) return callback(null, true);
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Callback-Token'],
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    name: 'SOS Beacon API',
    version: '1.0.0',
    disclaimer: 'Student prototype. Not a replacement for official emergency services.',
    smsProvider: smsService.provider(),
    smsConfigured: smsService.isConfigured(),
  });
});

app.get('/api/health', (req, res) =>
  res.json({
    ok: true,
    uptime: process.uptime(),
    database: { provider: 'supabase', schema: 'public', connected: isConnected(), tables: COLLECTIONS },
  }),
);

app.use('/api', apiLimiter, requireDB);
app.use('/api/auth', authRoutes);
// Backward-compatible auth endpoint for older deployed clients.
// New clients should use /api/auth/*.
app.use('/auth', apiLimiter, requireDB, authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api/locations', dataRoutes);
app.use('/api/notifications', dataRoutes);
app.use('/api/sms', smsRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

process.on('unhandledRejection', (reason) => console.error('[process] unhandled rejection:', reason));
process.on('uncaughtException', (error) => console.error('[process] uncaught exception:', error));

// Never start the API without a verified database connection: a server that
// accepts requests but cannot persist data would produce false success.
connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`[server] SOS Beacon API running at http://localhost:${PORT}`);
      console.log('[server] Database: Supabase PostgreSQL (RLS enabled)');
      console.log(`[server] SMS provider: ${smsService.provider()} (configured: ${smsService.isConfigured()})`);
      console.log(`[server] Allowed origins: ${env.allowedOrigins.join(', ')}`);
      connectSockets(server);
    });
  })
  .catch((error) => {
    console.error('[server] startup aborted because Supabase PostgreSQL is unavailable:', error.message);
    process.exit(1);
  });

module.exports = app;
