const express = require('express');
const router = express.Router();
const controller = require('../controllers/dataController');
const { protect } = require('../middleware/auth');

router.use(protect);

// Mounted at /api/locations
router.get('/history', controller.locationHistory);
// Mounted at /api/notifications
router.get('/', controller.listNotifications);

module.exports = router;
