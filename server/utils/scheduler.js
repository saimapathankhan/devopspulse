// Background loop that health-checks every service on an interval.
const Service = require('../models/Service');
const { checkService } = require('./healthCheck');

const DEFAULT_INTERVAL_MS = 60000;
const MIN_INTERVAL_MS = 5000;

let running = false;

// Checks all services once. Skips if the previous run is still going.
async function runChecks() {
  if (running) return { skipped: true, checked: 0 };
  running = true;
  try {
    const services = await Service.find();
    // One failing service must never stop the others.
    const results = await Promise.allSettled(services.map((s) => checkService(s)));
    results.forEach((r, i) => {
      if (r.status === 'rejected') {
        console.error(`Health check failed for ${services[i].name}:`, r.reason && r.reason.message);
      }
    });
    return { skipped: false, checked: services.length };
  } catch (err) {
    console.error('Scheduled health checks failed:', err.message);
    return { skipped: false, checked: 0 };
  } finally {
    running = false;
  }
}

// Starts the loop. Returns the timer, or null when disabled.
function startScheduler() {
  if (process.env.AUTO_CHECKS === 'false') {
    console.log('Automatic health checks are disabled (AUTO_CHECKS=false)');
    return null;
  }
  const interval = Math.max(
    Number(process.env.CHECK_INTERVAL_MS) || DEFAULT_INTERVAL_MS,
    MIN_INTERVAL_MS
  );
  console.log(`Automatic health checks every ${interval / 1000}s`);
  runChecks();
  return setInterval(runChecks, interval);
}

module.exports = { runChecks, startScheduler };