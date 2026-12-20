// Centralized error-handling middleware with proper status codes.
exports.errorHandler = (err, req, res, next) => {
  console.error(err.stack || err);

  // Mongoose validation errors → 400
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: 'Validation error', errors: messages });
  }

  // Duplicate key errors → 409
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate field value' });
  }

  // Cast errors (bad ObjectId) → 400
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id format' });
  }

  // JWT errors → 401
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
};
