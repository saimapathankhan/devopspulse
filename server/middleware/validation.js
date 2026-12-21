// Express-validator input validation rules for auth, service and incident endpoints.

const { body, validationResult } = require('express-validator');

// Runs after the rules: stops the request with 400 if any rule failed.
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

exports.registerValidation = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be 3–30 characters'),
  body('email')
    .isEmail()
    .withMessage('Must provide a valid email')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  handleValidation,
];

exports.loginValidation = [
  body('email')
    .isEmail()
    .withMessage('Must provide a valid email')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  handleValidation,
];

exports.serviceValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be 2-60 characters'),
  body('url')
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
    .withMessage('Must provide a valid http/https URL'),
  body('environment')
    .optional()
    .isIn(['dev', 'staging', 'prod'])
    .withMessage('Environment must be dev, staging or prod'),
  handleValidation,
];

exports.incidentCreateValidation = [
  body('service').isMongoId().withMessage('A valid service id is required'),
  body('title')
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Title must be 3-120 characters'),
  body('severity')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Severity must be low, medium or high'),
  body('assignedTo')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('assignedTo must be a valid user id'),
  handleValidation,
];

exports.incidentUpdateValidation = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Title must be 3-120 characters'),
  body('severity')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Severity must be low, medium or high'),
  body('assignedTo')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('assignedTo must be a valid user id'),
  handleValidation,
];