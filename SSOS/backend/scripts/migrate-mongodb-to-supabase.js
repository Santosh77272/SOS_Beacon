/**
 * One-time, transactional copy of SOS Beacon records into Supabase.
 * Password hashes are intentionally excluded; users must create Supabase Auth
 * accounts using their existing email to link their historical records.
 * Usage: npm run migrate:mongo
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const { Pool } = require('pg');
const env = require('../config/env');

const TABLES = [
  'users',
  'emergency_contacts',
  'sos_alerts',
  'user_profiles',
  'sos_logs',
  'notifications',
  'sos_locations',
];
const JSON_COLUMNS = new Set(['location_updates', 'summary']);

function id(value) {
  if (value == null) return null;
  return String(value);
}

function date(value, fallback = null) {
  if (value == null) return fallback;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

function plain(value) {
  if (value == null || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value === 'object' && typeof value.toHexString === 'function') return value.toHexString();
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]));
  }
  return value;
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function mapDocument(collection, doc) {
  const createdAt = date(doc.createdAt, new Date());
  const updatedAt = date(doc.updatedAt, createdAt);
  const userId = id(doc.userId);

  if (collection === 'users') {
    return {
      id: id(doc._id),
      auth_user_id: null,
      name: doc.name || '',
      email: String(doc.email || '').trim().toLowerCase(),
      phone: doc.phone || '',
      status: oneOf(doc.status, ['active', 'suspended', 'disabled'], 'active'),
      role: oneOf(doc.role, ['user', 'admin'], 'user'),
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'emergencycontacts') {
    return {
      id: id(doc._id),
      user_id: userId,
      name: doc.name || '',
      phone: doc.phone || '',
      relationship: doc.relationship || 'Family',
      consent: doc.consent !== false,
      consent_recorded_at: date(doc.consentRecordedAt, createdAt),
      is_primary: Boolean(doc.isPrimary),
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'emergencyalerts') {
    const legacy = doc.currentLocation || {};
    const summary = doc.summary || {};
    return {
      id: id(doc._id),
      user_id: userId,
      latitude: doc.latitude ?? legacy.latitude ?? null,
      longitude: doc.longitude ?? legacy.longitude ?? null,
      accuracy: doc.accuracy ?? legacy.accuracy ?? null,
      map_link: doc.mapLink || legacy.googleMapsUrl || '',
      status: oneOf(doc.status, ['pending', 'active', 'cancelled', 'resolved'], 'active'),
      trigger: oneOf(doc.trigger, ['manual', 'shake'], 'manual'),
      cancelled_at: date(doc.cancelledAt),
      resolved_at: date(doc.resolvedAt),
      location_updates: JSON.stringify(plain(doc.locationUpdates || [])),
      live_sharing: Boolean(doc.liveSharing),
      notified_contacts: Number(doc.notifiedContacts) || 0,
      notified_contact_ids: (doc.notifiedContactIds || []).map(id).filter(Boolean),
      sms_submission_status: oneOf(
        doc.smsSubmissionStatus,
        ['pending', 'submitted', 'partial', 'failed'],
        'pending',
      ),
      sms_delivery_status: oneOf(
        doc.smsDeliveryStatus,
        ['pending', 'delivered', 'partial', 'failed'],
        'pending',
      ),
      summary: JSON.stringify({
        submitted: Number(summary.submitted) || 0,
        failed: Number(summary.failed) || 0,
        delivered: Number(summary.delivered) || 0,
      }),
      live_share_token: doc.liveShareToken || null,
      share_label: doc.shareLabel || '',
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'userprofiles') {
    return {
      id: id(doc._id),
      user_id: userId,
      address: doc.address || '',
      city: doc.city || '',
      state: doc.state || '',
      country: doc.country || '',
      postal_code: doc.postalCode || '',
      blood_group: doc.bloodGroup || '',
      medical_notes: doc.medicalNotes || '',
      emergency_notes: doc.emergencyNotes || '',
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'soslogs') {
    return {
      id: id(doc._id),
      user_id: userId,
      alert_id: id(doc.alertId),
      action: doc.action || 'sms',
      details: doc.details || '',
      contact_id: id(doc.contactId),
      recipient: doc.recipient || '',
      recipient_name: doc.recipientName || '',
      twilio_message_sid: doc.twilioMessageSid || null,
      provider: doc.provider || 'mock',
      type: oneOf(doc.type, ['alert', 'cancellation', 'reset', 'verification', 'otp', 'system'], 'system'),
      status: oneOf(
        doc.status,
        ['queued', 'sent', 'delivered', 'failed', 'undelivered', 'logged'],
        'logged',
      ),
      error_message: doc.errorMessage || null,
      sent_at: date(doc.sentAt, createdAt),
      delivered_at: date(doc.deliveredAt),
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'notifications') {
    return {
      id: id(doc._id),
      user_id: userId,
      alert_id: id(doc.alertId || doc.emergencyAlertId),
      type: oneOf(doc.type, ['sos_alert', 'cancellation', 'sms_status', 'system'], 'system'),
      recipient: doc.recipient || doc.recipientPhone || '',
      recipient_name: doc.recipientName || '',
      message: doc.message || doc.title || '',
      status: doc.status || 'pending',
      delivery_status: doc.deliveryStatus || 'pending',
      provider_message_id: doc.providerMessageId || null,
      provider: doc.provider || doc.channel || '',
      error_message: doc.errorMessage || null,
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  if (collection === 'soslocations') {
    return {
      id: id(doc._id),
      user_id: userId,
      alert_id: id(doc.alertId),
      latitude: doc.latitude,
      longitude: doc.longitude,
      accuracy: doc.accuracy ?? null,
      map_link: doc.mapLink || '',
      captured_at: date(doc.capturedAt, createdAt),
      source: oneOf(doc.source, ['sos_alert', 'live_sharing', 'manual'], 'sos_alert'),
      created_at: createdAt,
      updated_at: updatedAt,
    };
  }

  throw new Error(`Unsupported MongoDB collection: ${collection}`);
}

async function insertRows(client, table, rows) {
  for (const row of rows) {
    const fields = Object.keys(row);
    const values = fields.map((field) => row[field]);
    const columns = fields.map((field) => `"${field}"`).join(', ');
    const placeholders = fields.map((field, index) =>
      `$${index + 1}${JSON_COLUMNS.has(field) ? '::jsonb' : ''}`,
    );
    await client.query(
      `INSERT INTO "${table}" (${columns}) VALUES (${placeholders.join(', ')})`,
      values,
    );
  }
}

async function main() {
  if (!env.supabaseDbUrl) throw new Error('Set SUPABASE_DB_URL in backend/.env first.');
  let pool = null;
  let client = null;
  let transactionStarted = false;
  try {
    await mongoose.connect(env.mongoUri, {
      dbName: env.mongoDbName,
      serverSelectionTimeoutMS: 10000,
    });
    if (mongoose.connection.name !== env.mongoDbName) {
      throw new Error(`Connected to unexpected MongoDB database "${mongoose.connection.name}".`);
    }

    pool = new Pool({ connectionString: env.supabaseDbUrl, max: 1 });
    client = await pool.connect();

    for (const table of TABLES) {
      const result = await client.query(`SELECT count(*)::integer AS count FROM "${table}"`);
      if (result.rows[0].count > 0) {
        throw new Error(`Target table "${table}" is not empty. Migration stopped to avoid overwriting data.`);
      }
    }

    await client.query('BEGIN');
    transactionStarted = true;
    const source = mongoose.connection.db;
    const collectionOrder = [
      ['users', 'users'],
      ['emergencycontacts', 'emergency_contacts'],
      ['emergencyalerts', 'sos_alerts'],
      ['userprofiles', 'user_profiles'],
      ['soslogs', 'sos_logs'],
      ['notifications', 'notifications'],
      ['soslocations', 'sos_locations'],
    ];
    const totals = {};

    for (const [collection, table] of collectionOrder) {
      const documents = await source.collection(collection).find({}).toArray();
      const rows = documents.map((doc) => mapDocument(collection, doc));
      await insertRows(client, table, rows);
      totals[table] = rows.length;
    }

    await client.query('COMMIT');
    transactionStarted = false;
    console.log('[migration] MongoDB records copied to Supabase PostgreSQL:');
    for (const [table, count] of Object.entries(totals)) console.log(`  ${table}: ${count}`);
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('[migration] Rollback failed:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    if (client) client.release();
    if (pool) await pool.end();
    if (mongoose.connection.readyState) await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error('[migration] Failed:', error.message);
  process.exitCode = 1;
});
