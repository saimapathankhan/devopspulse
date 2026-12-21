// Incident routes. All require login; delete is admin-only.
const express = require('express');
const router = express.Router();
const incidentController = require('../controllers/incidentController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const {
  incidentCreateValidation,
  incidentUpdateValidation,
} = require('../middleware/validation');

router.use(authenticate);

router.get('/', incidentController.list);
router.get('/:id', incidentController.get);
router.post('/', incidentCreateValidation, incidentController.create);
router.put('/:id', incidentUpdateValidation, incidentController.update);
router.post('/:id/resolve', incidentController.resolve);
router.post('/:id/suggest', incidentController.suggest);
router.delete('/:id', authorize('admin'), incidentController.remove);

module.exports = router;