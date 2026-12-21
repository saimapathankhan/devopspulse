// DevOpsPulse server entry point.
// Express with MongoDB: auth, roles, services, incidents, error handling.
require('dotenv').config();

// Use Google DNS so the Atlas (mongodb+srv) SRV lookup works on networks that block it.
require('node:dns').setServers(['8.8.8.8', '8.8.4.4']);

const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const errorHandler = require('./middleware/errorHandler').errorHandler;
const { authenticate } = require('./middleware/auth');
const { authorize } = require('./middleware/role');
const { startScheduler } = require('./utils/scheduler');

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

// Services routes
app.use('/api/services', require('./routes/services'));

// Incidents routes
app.use('/api/incidents', require('./routes/incidents'));

// Analytics routes
app.use('/api/analytics', require('./routes/analytics'));

// Centralized error handling (must stay last)
app.use(errorHandler);

async function start() {
  await connectDB();
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
    // Automatic health checks run only when the server is started directly.
    startScheduler();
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