const { defineModel } = require('../db/supabaseModel');

const UserProfile = defineModel({
  name: 'UserProfile',
  table: 'user_profiles',
  columns: {
    id: 'id',
    userId: 'user_id',
    address: 'address',
    city: 'city',
    state: 'state',
    country: 'country',
    postalCode: 'postal_code',
    bloodGroup: 'blood_group',
    medicalNotes: 'medical_notes',
    emergencyNotes: 'emergency_notes',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
});

UserProfile.serializeProfile = (profile) => {
  if (!profile) return null;
  return {
    userId: String(profile.userId),
    address: profile.address || '',
    city: profile.city || '',
    state: profile.state || '',
    country: profile.country || '',
    postalCode: profile.postalCode || '',
    bloodGroup: profile.bloodGroup || '',
    medicalNotes: profile.medicalNotes || '',
    emergencyNotes: profile.emergencyNotes || '',
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
};

module.exports = UserProfile;
