const request = require('supertest');
const app = require('../server');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const { runChecks } = require('../utils/scheduler');

describe('Automatic health checks', () => {
  let token;
  let badId;
  let goodId;
  const realFetch = global.fetch;
  const auth = () => ({ Authorization: `Bearer ${token}` });

  // Fake network: URLs containing "bad" fail, everything else is up.
  const fakeFetch = (badIsUp = false) =>
    jest.fn().mockImplementation(async (url) => {
      if (String(url).includes('bad') && !badIsUp) throw new Error('connection refused');
      return { ok: true, status: 200 };
    });

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'scheduser', email: 'scheduser@example.com', password: 'secret123' });
    token = reg.body.token;

    const bad = await request(app)
      .post('/api/services')
      .set(auth())
      .send({ name: 'sched-bad', url: 'http://bad.example.test', environment: 'prod' });
    const good = await request(app)
      .post('/api/services')
      .set(auth())
      .send({ name: 'sched-good', url: 'http://good.example.test', environment: 'prod' });
    badId = bad.body.service._id;
    goodId = good.body.service._id;
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  test('marks services up/down and opens one incident, even after repeated runs', async () => {
    global.fetch = fakeFetch(false);

    await runChecks();
    await runChecks();

    const bad = await Service.findById(badId);
    const good = await Service.findById(goodId);
    expect(bad.status).toBe('down');
    expect(good.status).toBe('up');
    expect(await Incident.countDocuments({ service: badId, status: 'open' })).toBe(1);
    expect(await Incident.countDocuments({ service: goodId })).toBe(0);
  });

  test('resolves the auto incident when the service recovers', async () => {
    global.fetch = fakeFetch(true);

    await runChecks();

    const bad = await Service.findById(badId);
    expect(bad.status).toBe('up');
    expect(await Incident.countDocuments({ service: badId, status: 'open' })).toBe(0);
    expect(await Incident.countDocuments({ service: badId, status: 'resolved' })).toBe(1);
  });

  test('a failing service does not stop the other checks', async () => {
    global.fetch = fakeFetch(false);

    const result = await runChecks();

    expect(result.skipped).toBe(false);
    expect(result.checked).toBeGreaterThanOrEqual(2);
    const good = await Service.findById(goodId);
    expect(good.status).toBe('up');
  });

  test('skips a run while the previous one is still in progress', async () => {
    const resolvers = [];
    global.fetch = jest.fn().mockImplementation(
      () => new Promise((resolve) => resolvers.push(() => resolve({ ok: true, status: 200 })))
    );

    const first = runChecks();
    // Wait until the first run has reached the (hanging) fetch.
    for (let i = 0; i < 50 && global.fetch.mock.calls.length === 0; i += 1) {
      await new Promise((r) => setTimeout(r, 20));
    }

    const second = await runChecks();
    expect(second.skipped).toBe(true);

    resolvers.forEach((release) => release());
    const done = await first;
    expect(done.skipped).toBe(false);
  });
});