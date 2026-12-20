// Service routes. All require login; delete is admin-only.
const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { serviceValidation } = require('../middleware/validation');

router.use(authenticate);

router.get('/', serviceController.list);
router.get('/:id', serviceController.get);
router.post('/', serviceValidation, serviceController.create);
router.put('/:id', serviceValidation, serviceController.update);
router.post('/:id/check', serviceController.check);
router.delete('/:id', authorize('admin'), serviceController.remove);

module.exports = router;