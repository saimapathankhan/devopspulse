const request = require('supertest');
const app = require('../server');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');

describe('Analytics', () => {
  let token;
  let svcId;
  let emptyId;
  const realFetch = global.fetch;
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const HOUR = 60 * 60 * 1000;
  const BUCKET_24H = 30 * 60 * 1000;

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'anauser', email: 'anauser@example.com', password: 'secret123' });
    token = reg.body.token;

    const a = await request(app)
      .post('/api/services')
      .set(auth())
      .send({ name: 'ana-main', url: 'http://ana-main.example.test', environment: 'prod' });
    const b = await request(app)
      .post('/api/services')
      .set(auth())
      .send({ name: 'ana-empty', url: 'http://ana-empty.example.test', environment: 'dev' });
    svcId = a.body.service._id;
    emptyId = b.body.service._id;

    // Aligned to the start of a previous 30 minute bucket so both rows share one bucket.
    const base = Math.floor(Date.now() / BUCKET_24H) * BUCKET_24H - BUCKET_24H;
    await CheckResult.create([
      { service: svcId, status: 'up', responseTimeMs: 100, checkedAt: new Date(base + 1000) },
      { service: svcId, status: 'up', responseTimeMs: 300, checkedAt: new Date(base + 2000) },
      { service: svcId, status: 'down', responseTimeMs: 15, checkedAt: new Date(base + 3000) },
      // Older than 24 hours: must be ignored for hours=24.
      { service: svcId, status: 'down', responseTimeMs: 15, checkedAt: new Date(Date.now() - 48 * HOUR) },
    ]);
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  test('requires a token', async () => {
    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(401);
  });

  test('summary returns uptime and average response time, ignoring old checks', async () => {
    const res = await request(app).get('/api/analytics/summary?hours=24').set(auth());
    expect(res.status).toBe(200);

    const main = res.body.services.find((s) => s.name === 'ana-main');
    expect(main.checks).toBe(3);
    expect(main.uptimePct).toBe(66.7);
    expect(main.avgResponseMs).toBe(200);

    const empty = res.body.services.find((s) => s.name === 'ana-empty');
    expect(empty.checks).toBe(0);
    expect(empty.uptimePct).toBeNull();
    expect(empty.avgResponseMs).toBeNull();
  });

  test('history groups successful checks into time buckets', async () => {
    const res = await request(app).get('/api/analytics/history?hours=24').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.bucketMinutes).toBe(30);
    expect(res.body.services.map((s) => s.name)).toEqual(
      expect.arrayContaining(['ana-main', 'ana-empty'])
    );

    const withValue = res.body.points.filter((p) => p[svcId] !== undefined);
    expect(withValue).toHaveLength(1);
    expect(withValue[0][svcId]).toBe(200);
  });

  test('a successful check is saved to history', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    const before = await CheckResult.countDocuments({ service: emptyId });

    const res = await request(app).post(`/api/services/${emptyId}/check`).set(auth());
    expect(res.status).toBe(200);

    const rows = await CheckResult.find({ service: emptyId });
    expect(rows).toHaveLength(before + 1);
    expect(rows[rows.length - 1].status).toBe('up');
  });

  test('a failed check is saved to history as down', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('connection refused'));
    await Service.findByIdAndUpdate(emptyId, { status: 'unknown' });
    const before = await CheckResult.countDocuments({ service: emptyId, status: 'down' });

    const res = await request(app).post(`/api/services/${emptyId}/check`).set(auth());
    expect(res.status).toBe(200);

    expect(await CheckResult.countDocuments({ service: emptyId, status: 'down' })).toBe(before + 1);
  });

  test('invalid hours falls back to 24', async () => {
    const res = await request(app).get('/api/analytics/summary?hours=abc').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.hours).toBe(24);
  });
});