// Analytics controller: uptime summary and response time history from CheckResult.
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');

const MIN_MS = 60 * 1000;

// Reads ?hours= (1 to 168, default 24).
function parseHours(query) {
  const h = parseInt(query.hours, 10);
  if (!Number.isFinite(h)) return 24;
  return Math.min(Math.max(h, 1), 168);
}

// Wider time buckets for longer ranges keep charts readable.
function bucketMsFor(hours) {
  if (hours <= 1) return 5 * MIN_MS;
  if (hours <= 24) return 30 * MIN_MS;
  return 180 * MIN_MS;
}

const round1 = (n) => Math.round(n * 10) / 10;

exports.summary = async (req, res, next) => {
  try {
    const hours = parseHours(req.query);
    const since = new Date(Date.now() - hours * 60 * MIN_MS);

    const [services, rows] = await Promise.all([
      Service.find().select('name environment').sort({ name: 1 }),
      CheckResult.aggregate([
        { $match: { checkedAt: { $gte: since } } },
        {
          $group: {
            _id: '$service',
            total: { $sum: 1 },
            up: { $sum: { $cond: [{ $eq: ['$status', 'up'] }, 1, 0] } },
            // Response time only counts successful checks ($avg ignores null).
            avgMs: { $avg: { $cond: [{ $eq: ['$status', 'up'] }, '$responseTimeMs', null] } },
          },
        },
      ]),
    ]);

    const byId = new Map(rows.map((r) => [String(r._id), r]));
    let totalChecks = 0;
    let totalUp = 0;

    const list = services.map((s) => {
      const r = byId.get(String(s._id));
      if (r) {
        totalChecks += r.total;
        totalUp += r.up;
      }
      return {
        serviceId: s._id,
        name: s.name,
        environment: s.environment,
        checks: r ? r.total : 0,
        uptimePct: r ? round1((r.up / r.total) * 100) : null,
        avgResponseMs: r && r.avgMs != null ? Math.round(r.avgMs) : null,
      };
    });

    res.json({
      hours,
      overall: {
        checks: totalChecks,
        uptimePct: totalChecks ? round1((totalUp / totalChecks) * 100) : null,
      },
      services: list,
    });
  } catch (err) {
    next(err);
  }
};

exports.history = async (req, res, next) => {
  try {
    const hours = parseHours(req.query);
    const since = new Date(Date.now() - hours * 60 * MIN_MS);
    const bucketMs = bucketMsFor(hours);

    const [services, rows] = await Promise.all([
      Service.find().select('name').sort({ name: 1 }),
      CheckResult.aggregate([
        { $match: { checkedAt: { $gte: since }, status: 'up' } },
        {
          $group: {
            _id: {
              service: '$service',
              bucket: {
                $subtract: [
                  { $toLong: '$checkedAt' },
                  { $mod: [{ $toLong: '$checkedAt' }, bucketMs] },
                ],
              },
            },
            avgMs: { $avg: '$responseTimeMs' },
          },
        },
      ]),
    ]);

    // One point per time bucket, with one value per service (keyed by service id).
    const points = new Map();
    rows.forEach((r) => {
      const t = r._id.bucket;
      if (!points.has(t)) points.set(t, { t: new Date(t).toISOString() });
      points.get(t)[String(r._id.service)] = Math.round(r.avgMs);
    });

    res.json({
      hours,
      bucketMinutes: bucketMs / MIN_MS,
      services: services.map((s) => ({ id: String(s._id), name: s.name })),
      points: [...points.entries()].sort((a, b) => a[0] - b[0]).map(([, p]) => p),
    });
  } catch (err) {
    next(err);
  }
};