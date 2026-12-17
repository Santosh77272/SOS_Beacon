const UserProfile = require('../models/UserProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validate, rules, normalizePhone } = require('../utils/validation');
const { logActivity } = require('../utils/activity');

const profileFields = {
  address: [rules.string(0, 240)],
  city: [rules.string(0, 80)],
  state: [rules.string(0, 80)],
  country: [rules.string(0, 80)],
  postalCode: [rules.string(0, 20)],
  bloodGroup: [rules.string(0, 10)],
  medicalNotes: [rules.string(0, 1000)],
  emergencyNotes: [rules.string(0, 1000)],
};

async function ensureProfile(userId) {
  let profile = await UserProfile.findOne({ userId });
  if (!profile) {
    profile = await UserProfile.create({ userId });
    console.log(`[db] userprofile inserted (on demand): ${profile._id} for user=${userId}`);
  }
  return profile;
}

const getProfile = asyncHandler(async (req, res) => {
  const profile = await ensureProfile(req.user._id);
  res.json({
    ok: true,
    user: req.user.toSafeObject(),
    profile: UserProfile.serializeProfile(profile),
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = validate(
    {
      name: [rules.required(), rules.string(2, 80)],
      phone: [rules.phone()],
      ...profileFields,
    },
    req.body,
  );

  req.user.name = String(data.name).trim();
  req.user.phone = data.phone ? normalizePhone(data.phone) : '';
  await req.user.save();
  console.log(`[db] user updated: ${req.user._id}`);

  const profile = await ensureProfile(req.user._id);
  for (const field of Object.keys(profileFields)) {
    if (data[field] !== undefined) profile[field] = String(data[field]).trim();
  }
  await profile.save();
  console.log(`[db] userprofile updated: ${profile._id} for user=${req.user._id}`);

  await logActivity(req.user._id, 'profile_update', 'Profile saved');
  res.json({
    ok: true,
    message: 'Profile saved.',
    user: req.user.toSafeObject(),
    profile: UserProfile.serializeProfile(profile),
  });
});

module.exports = { getProfile, updateProfile };
