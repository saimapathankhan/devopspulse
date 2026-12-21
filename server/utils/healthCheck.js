// Pings one service, stores up/down + response time, and syncs incidents.
// Shared by the "Check now" button and the background scheduler.
const { syncIncident } = require('./incidentSync');

const CHECK_TIMEOUT_MS = 5000;

async function checkService(service) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  let status = 'down';

  try {
    const response = await fetch(service.url, { signal: controller.signal });
    status = response.ok ? 'up' : 'down';
  } catch (_e) {
    status = 'down';
  } finally {
    clearTimeout(timer);
  }

  service.status = status;
  service.responseTimeMs = Date.now() - started;
  service.lastCheckedAt = new Date();
  await service.save();

  // An incident problem must never break the health check itself.
  try {
    await syncIncident(service, status);
  } catch (e) {
    console.error('Incident sync failed:', e.message);
  }

  return service;
}

module.exports = { checkService, CHECK_TIMEOUT_MS };