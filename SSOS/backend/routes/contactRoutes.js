const express = require('express');
const router = express.Router();
const controller = require('../controllers/contactController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', controller.listContacts);
router.post('/', controller.createContact);
router.put('/:id', controller.updateContact);
router.delete('/:id', controller.deleteContact);

module.exports = router;
