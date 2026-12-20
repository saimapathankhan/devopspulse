// Database connection helper.
// Tests run against mongodb-memory-server via TEST_MONGODB_URI.
const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not set. Check server/.env');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected');
}

module.exports = { connectDB };
