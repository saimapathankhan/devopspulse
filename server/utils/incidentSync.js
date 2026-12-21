// Keeps incidents in sync with health check results.
const Incident = require('../models/Incident');

async function syncIncident(service, status) {
  if (status === 'down') {
    // Do not open a second incident while one is already open.
    const existing = await Incident.findOne({ service: service._id, status: 'open' });
    if (existing) return existing;

    return Incident.create({
      service: service._id,
      title: `${service.name} is down`,
      severity: service.environment === 'prod' ? 'high' : 'medium',
      source: 'auto',
    });
  }

  if (status === 'up') {
    // Only auto-created incidents are auto-resolved.
    await Incident.updateMany(
      { service: service._id, status: 'open', source: 'auto' },
      { status: 'resolved', resolvedAt: new Date() }
    );
  }
  return null;
}

module.exports = { syncIncident };