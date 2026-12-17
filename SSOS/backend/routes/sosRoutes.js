const express = require('express');
const router = express.Router();
const controller = require('../controllers/sosController');
const { protect } = require('../middleware/auth');
const { sosLimiter } = require('../middleware/rateLimiter');

// Public share endpoint: a request carrying the unguessable liveShareToken
// token is handled by the share view. Others fall through to the protected
// routes registered right after this one.
router.get('/:id/live-location', (req, res, next) => {
  if (!req.query.token) return next();
  return controller.getLiveLocationShare(req, res);
});

router.use(protect);

router.post('/', sosLimiter, controller.createAlert);
// Explicit alias used by the frontend: send an automatic SOS alert.
router.post('/send', sosLimiter, controller.createAlert);
router.get('/history', controller.history);
router.get('/:id', controller.getAlert);
router.post('/:id/cancel', controller.cancelAlert);
router.post('/location-update', controller.updateLocation);
router.post('/live-sharing', controller.setLiveSharing);
router.get('/:id/live-link', controller.getLiveLink);
// Owner view of the same URL (only reached without a share token, or with a
// token AND a valid Supabase session — the share view wins when a token is present).
router.get('/:id/live-location', controller.getLiveLocationOwner);

module.exports = router;
