const EmergencyContact = require('../models/EmergencyContact');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { validate, rules, normalizePhone } = require('../utils/validation');
const { logActivity } = require('../utils/activity');

const MAX_CONTACTS = 5;

const contactSchema = {
  name: [rules.string(2, 80)],
  phone: [rules.required(), rules.phone()],
  relationship: [rules.string(1, 60)],
  consent: [rules.boolean()],
  isPrimary: [rules.boolean()],
};

async function findOwnedContact(req) {
  const contact = await EmergencyContact.findOne({ _id: req.params.id, userId: req.user._id });
  if (!contact) throw ApiError.notFound('Emergency contact not found.');
  return contact;
}

const listContacts = asyncHandler(async (req, res) => {
  const contacts = await EmergencyContact.find({ userId: req.user._id }).sort({
    isPrimary: -1,
    createdAt: 1,
  });

  res.json({
    ok: true,
    count: contacts.length,
    max: MAX_CONTACTS,
    contacts: contacts.map((c) => c.toSafeObject()),
  });
});

// Contacts are saved directly. No OTP, no verification SMS, no extra step.
const createContact = asyncHandler(async (req, res) => {
  const data = validate(contactSchema, req.body);
  const count = await EmergencyContact.countDocuments({ userId: req.user._id });
  if (count >= MAX_CONTACTS) {
    throw ApiError.badRequest(`You can add a maximum of ${MAX_CONTACTS} emergency contacts.`);
  }

  const phone = normalizePhone(data.phone);
  if (await EmergencyContact.exists({ userId: req.user._id, phone })) {
    throw ApiError.conflict('This phone number is already one of your emergency contacts.');
  }

  if (data.isPrimary) {
    await EmergencyContact.updateMany({ userId: req.user._id }, { isPrimary: false });
  }

  const contact = await EmergencyContact.create({
    userId: req.user._id,
    name: String(data.name || '').trim() || 'Trusted contact',
    phone,
    relationship: data.relationship ? String(data.relationship).trim() : 'Family',
    // Consent is recorded when the contact is saved and is required for alerts.
    consent: data.consent !== false,
    consentRecordedAt: new Date(),
    isPrimary: Boolean(data.isPrimary),
  });

  console.log(`[db] emergencycontact inserted: ${contact._id} user=${req.user._id}`);
  await logActivity(req.user._id, 'contact_add', `Contact added: ${contact.name}`);
  res.status(201).json({
    ok: true,
    message: 'Contact saved.',
    contact: contact.toSafeObject(),
  });
});

const updateContact = asyncHandler(async (req, res) => {
  const data = validate(contactSchema, req.body);
  const contact = await findOwnedContact(req);
  const phone = normalizePhone(data.phone);

  const duplicate = await EmergencyContact.exists({
    userId: req.user._id,
    phone,
    _id: { $ne: contact._id },
  });
  if (duplicate) throw ApiError.conflict('Another contact already uses this phone number.');

  contact.name = String(data.name || '').trim() || 'Trusted contact';
  contact.phone = phone;
  contact.relationship = data.relationship ? String(data.relationship).trim() : 'Family';
  const nextConsent = data.consent !== false;
  if (nextConsent !== contact.consent) contact.consentRecordedAt = new Date();
  contact.consent = nextConsent;
  contact.isPrimary = Boolean(data.isPrimary);

  if (contact.isPrimary) {
    await EmergencyContact.updateMany(
      { userId: req.user._id, _id: { $ne: contact._id } },
      { isPrimary: false },
    );
  }

  await contact.save();
  console.log(`[db] emergencycontact updated: ${contact._id} user=${req.user._id}`);
  await logActivity(req.user._id, 'contact_update', `Contact updated: ${contact.name}`);
  res.json({
    ok: true,
    message: 'Contact updated.',
    contact: contact.toSafeObject(),
  });
});

const deleteContact = asyncHandler(async (req, res) => {
  const contact = await findOwnedContact(req);
  await contact.deleteOne();
  console.log(`[db] emergencycontact deleted: ${contact._id} user=${req.user._id}`);
  await logActivity(req.user._id, 'contact_delete', `Contact removed: ${contact.name}`);
  res.json({ ok: true, message: 'Contact removed.' });
});

module.exports = {
  listContacts,
  createContact,
  updateContact,
  deleteContact,
};
