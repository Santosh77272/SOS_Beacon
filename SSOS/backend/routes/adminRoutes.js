const express = require('express');
const router = express.Router();
const controller = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/dashboard', controller.dashboard);
router.get('/alerts', controller.listAlerts);
router.get('/alerts/:id', controller.getAlert);
router.get('/users', controller.listUsers);

module.exports = router;
