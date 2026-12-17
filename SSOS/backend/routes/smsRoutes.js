const express = require('express');
const router = express.Router();
const controller = require('../controllers/smsController');

// Public callback: Twilio cannot send a user access token. Protected by callback token.
router.post('/status-callback', controller.statusCallback);

module.exports = router;
