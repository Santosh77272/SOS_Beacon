const ApiError = require('./ApiError');

const E164 = /^\+[1-9]\d{6,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

const rules = {
  required: (msg = 'This field is required.') => (value) =>
    value === undefined || value === null || (typeof value === 'string' && !value.trim())
      ? msg
      : null,

  string: (min = 1, max = 200) => (value) => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string') return 'Must be a string.';
    if (value.trim().length < min) return `Must be at least ${min} characters.`;
    if (value.trim().length > max) return `Must be at most ${max} characters.`;
    return null;
  },

  email: () => (value) =>
    value === undefined || value === null || value === ''
      ? null
      : EMAIL.test(String(value).trim())
        ? null
        : 'Enter a valid email address.',

  phone: () => (value) =>
    value === undefined || value === null || value === ''
      ? null
      : E164.test(String(value).replace(/[\s()-]/g, ''))
        ? null
        : 'Enter a phone number in E.164 format, e.g. +919876543210.',

  password: () => (value) => {
    if (typeof value !== 'string') return 'Enter a password.';
    if (value.length < 8) return 'Password must be at least 8 characters.';
    if (value.length > 128) return 'Password is too long.';
    if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
      return 'Password must contain at least one letter and one number.';
    }
    return null;
  },

  number: (min, max) => (value) => {
    if (value === '' || value === undefined || value === null) return null;
    const num = Number(value);
    if (Number.isNaN(num)) {
      return 'Must be a number.';
    }
    if (min !== undefined && num < min) return `Must be at least ${min}.`;
    if (max !== undefined && num > max) return `Must be at most ${max}.`;
    return null;
  },

  latitude: () => (value) => {
    const num = Number(value);
    return Number.isFinite(num) && num >= -90 && num <= 90
      ? null
      : 'Latitude must be between -90 and 90.';
  },

  longitude: () => (value) => {
    const num = Number(value);
    return Number.isFinite(num) && num >= -180 && num <= 180
      ? null
      : 'Longitude must be between -180 and 180.';
  },

  oneOf: (values) => (value) =>
    value === undefined || value === null || value === '' || values.includes(value)
      ? null
      : `Must be one of: ${values.join(', ')}.`,

  boolean: () => (value) =>
    value === undefined || typeof value === 'boolean' ? null : 'Must be true or false.',

  objectId: () => (value) =>
    OBJECT_ID.test(String(value)) ? null : 'Invalid identifier.',

  // Used for GPS capture timestamps so stale coordinates cannot be submitted.
  timestamp: (maxAgeMs = 120000) => (value) => {
    if (value === undefined || value === null || value === '') return null;
    const time = Date.parse(value);
    if (Number.isNaN(time)) return 'Must be a valid ISO timestamp.';
    if (Math.abs(Date.now() - time) > maxAgeMs) {
      return 'Location is stale. Capture a fresh GPS position before sending SOS.';
    }
    return null;
  },
};

function validate(schema, data = {}) {
  const errors = [];
  for (const [field, fieldRules] of Object.entries(schema)) {
    for (const rule of fieldRules) {
      const message = rule(data[field], field, data);
      if (message) {
        errors.push({ field, message });
        break;
      }
    }
  }
  if (errors.length) throw ApiError.badRequest('Please correct the highlighted fields.', errors);
  return data;
}

function normalizePhone(value) {
  return String(value).replace(/[\s()-]/g, '');
}

module.exports = { validate, rules, normalizePhone, E164 };
