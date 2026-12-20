// Service model: a monitored service (API, website, etc.).
const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    url: { type: String, required: true, trim: true },
    environment: { type: String, enum: ['dev', 'staging', 'prod'], default: 'dev' },
    status: { type: String, enum: ['unknown', 'up', 'down'], default: 'unknown' },
    responseTimeMs: { type: Number },
    lastCheckedAt: { type: Date },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);