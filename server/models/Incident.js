// Incident model: a problem with a monitored service.
const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    title: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    source: { type: String, enum: ['auto', 'manual'], default: 'manual' },
    openedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

incidentSchema.index({ service: 1, status: 1 });

module.exports = mongoose.model('Incident', incidentSchema);