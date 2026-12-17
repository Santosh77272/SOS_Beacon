const express = require('express');
const router = express.Router();
const controller = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.get('/me', protect, controller.me);
router.put('/profile', protect, controller.updateProfile);

module.exports = router;
