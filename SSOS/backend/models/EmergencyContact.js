const { defineModel } = require('../db/supabaseModel');

module.exports = defineModel({
  name: 'EmergencyContact',
  table: 'emergency_contacts',
  columns: {
    id: 'id',
    userId: 'user_id',
    name: 'name',
    phone: 'phone',
    relationship: 'relationship',
    consent: 'consent',
    consentRecordedAt: 'consent_recorded_at',
    isPrimary: 'is_primary',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  toSafeObject(contact) {
    return {
      id: String(contact.id || contact._id),
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      consent: Boolean(contact.consent),
      consentRecordedAt: contact.consentRecordedAt,
      isPrimary: Boolean(contact.isPrimary),
      createdAt: contact.createdAt,
    };
  },
});
