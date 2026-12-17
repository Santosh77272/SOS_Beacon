const { AsyncLocalStorage } = require('async_hooks');
const { createClient } = require('@supabase/supabase-js');
const env = require('../config/env');

const requestClient = new AsyncLocalStorage();
let connected = false;
let publicClient = null;

function assertConfig() {
  if (!env.supabaseUrl || !env.supabasePublishableKey) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured.');
  }
}

function createSupabaseClient(accessToken) {
  assertConfig();
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}

function getClient() {
  const client = requestClient.getStore();
  if (!client) {
    throw new Error('Database access requires an authenticated Supabase request context.');
  }
  return client;
}

function getPublicClient() {
  if (!publicClient) publicClient = createSupabaseClient();
  return publicClient;
}

function runWithClient(client, callback) {
  return requestClient.run(client, async () => await callback());
}

async function connectDB() {
  const { data, error } = await getPublicClient().rpc('check_app_schema');
  if (error) {
    connected = false;
    throw new Error(`Could not verify the Supabase schema: ${error.message}`);
  }
  if (data !== true) {
    connected = false;
    throw new Error('Supabase application tables are missing. Run backend/supabase/schema.sql in the SQL Editor.');
  }
  connected = true;
  console.log('[db] connected to Supabase');
}

function isConnected() {
  return connected;
}

function requireDB(req, res, next) {
  if (!isConnected()) {
    return res.status(503).json({
      ok: false,
      message: 'Database is temporarily unavailable. Please try again shortly.',
    });
  }
  return next();
}

module.exports = {
  connectDB,
  createSupabaseClient,
  getClient,
  getPublicClient,
  isConnected,
  requireDB,
  runWithClient,
};
