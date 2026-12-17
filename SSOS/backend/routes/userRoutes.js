const express = require('express');
const router = express.Router();
const controller = require('../controllers/userController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/profile', controller.getProfile);
router.put('/profile', controller.updateProfile);

module.exports = router;
