// Database connection helper.
// Tests run against mongodb-memory-server via TEST_MONGODB_URI.
const mongoose = require('mongoose');

async function connectDB() {
  const uri =
    process.env.TEST_MONGODB_URI ||
    process.env.MONGODB_URI ||
    'mongodb://localhost:27017/devopspulse';

  await mongoose.connect(uri);
}

module.exports = { connectDB };
