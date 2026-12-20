// DevOpsPulse server entry point.
// JWT Authentication phase: Express with MongoDB, auth routes, error handling.

const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const errorHandler = require('./middleware/errorHandler').errorHandler;
const { authenticate } = require('./middleware/auth');
const { authorize } = require('./middleware/role');

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Auth routes
app.use('/api/auth', require('./routes/auth'));

// Admin-only route (used to verify role-based access)
app.get('/api/admin/ping', authenticate, authorize('admin'), (_req, res) => {
  res.json({ ok: true });
});

// Centralized error handling
app.use(errorHandler);

async function start() {
  await connectDB();
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

// Only auto-start when run directly, not when required by tests.
if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = app;
module.exports.start = start;