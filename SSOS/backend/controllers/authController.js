const UserProfile = require('../models/UserProfile');
const EmergencyContact = require('../models/EmergencyContact');
const SOSAlert = require('../models/SOSAlert');
const asyncHandler = require('../utils/asyncHandler');
const { validate, rules, normalizePhone } = require('../utils/validation');

const me = asyncHandler(async (req, res) => {
  const [contactCount, alertCount, profile] = await Promise.all([
    EmergencyContact.countDocuments({ userId: req.user._id }),
    SOSAlert.countDocuments({ userId: req.user._id }),
    UserProfile.findOne({ userId: req.user._id }),
  ]);

  res.json({
    ok: true,
    user: {
      ...req.user.toSafeObject(),
      contactCount,
      alertCount,
    },
    profile: UserProfile.serializeProfile(profile),
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = validate(
    {
      name: [rules.required(), rules.string(2, 80)],
      phone: [rules.phone()],
    },
    req.body,
  );

  req.user.name = String(data.name).trim();
  req.user.phone = data.phone ? normalizePhone(data.phone) : '';
  await req.user.save();

  res.json({ ok: true, message: 'Profile updated.', user: req.user.toSafeObject() });
});

module.exports = { me, updateProfile };
