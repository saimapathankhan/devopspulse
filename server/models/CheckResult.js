// CheckResult model: one row per health check, used for uptime and trend charts.
const mongoose = require('mongoose');

const RETENTION_DAYS = 7;

const checkResultSchema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  status: { type: String, enum: ['up', 'down'], required: true },
  responseTimeMs: { type: Number },
  checkedAt: { type: Date, default: Date.now },
});

// Fast lookups per service and time range.
checkResultSchema.index({ service: 1, checkedAt: -1 });
// MongoDB deletes rows older than RETENTION_DAYS by itself (keeps Atlas storage small).
checkResultSchema.index({ checkedAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 60 * 60 });

module.exports = mongoose.model('CheckResult', checkResultSchema);