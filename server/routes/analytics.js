// Analytics routes. All require login.
const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/summary', analyticsController.summary);
router.get('/history', analyticsController.history);

module.exports = router;