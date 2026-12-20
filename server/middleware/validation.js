// Express-validator input validation rules for auth endpoints.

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
  body('role')
    .optional()
    .isIn(['admin', 'developer'])
    .withMessage('Role must be admin or developer'),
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