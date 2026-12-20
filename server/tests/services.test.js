const http = require('http');
const request = require('supertest');
const app = require('../server');
const User = require('../models/User');

describe('Services API', () => {
  let devToken;
  let adminToken;
  let serviceId;
  let targetServer;
  let targetUrl;

  beforeAll(async () => {
    // Tiny local server to act as a healthy service for health checks.
    targetServer = http.createServer((_req, res) => {
      res.writeHead(200);
      res.end('ok');
    });
    await new Promise((resolve) => targetServer.listen(0, '127.0.0.1', resolve));
    targetUrl = `http://127.0.0.1:${targetServer.address().port}`;

    const dev = await request(app)
      .post('/api/auth/register')
      .send({ username: 'svcdev', email: 'svcdev@example.com', password: 'secret123' });
    devToken = dev.body.token;

    await request(app)
      .post('/api/auth/register')
      .send({ username: 'svcadmin', email: 'svcadmin@example.com', password: 'secret123' });
    await User.updateOne({ email: 'svcadmin@example.com' }, { role: 'admin' });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'svcadmin@example.com', password: 'secret123' });
    adminToken = login.body.token;
  });

  afterAll(async () => {
    await new Promise((resolve) => targetServer.close(resolve));
  });

  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  test('rejects listing without a token', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(401);
  });

  test('developer can create a service', async () => {
    const res = await request(app)
      .post('/api/services')
      .set(auth(devToken))
      .send({ name: 'billing-api', url: targetUrl, environment: 'prod' });
    expect(res.status).toBe(201);
    expect(res.body.service.name).toBe('billing-api');
    expect(res.body.service.status).toBe('unknown');
    serviceId = res.body.service._id;
  });

  test('rejects invalid url', async () => {
    const res = await request(app)
      .post('/api/services')
      .set(auth(devToken))
      .send({ name: 'bad-service', url: 'not a url' });
    expect(res.status).toBe(400);
  });

  test('rejects duplicate service name', async () => {
    const res = await request(app)
      .post('/api/services')
      .set(auth(devToken))
      .send({ name: 'billing-api', url: targetUrl });
    expect(res.status).toBe(409);
  });

  test('lists and gets services', async () => {
    const list = await request(app).get('/api/services').set(auth(devToken));
    expect(list.status).toBe(200);
    expect(list.body.services.length).toBeGreaterThanOrEqual(1);

    const one = await request(app).get(`/api/services/${serviceId}`).set(auth(devToken));
    expect(one.status).toBe(200);
    expect(one.body.service.name).toBe('billing-api');
  });

  test('returns 400 for malformed id and 404 for unknown id', async () => {
    const bad = await request(app).get('/api/services/123').set(auth(devToken));
    expect(bad.status).toBe(400);

    const missing = await request(app)
      .get('/api/services/64b64b64b64b64b64b64b64b')
      .set(auth(devToken));
    expect(missing.status).toBe(404);
  });

  test('developer can update a service', async () => {
    const res = await request(app)
      .put(`/api/services/${serviceId}`)
      .set(auth(devToken))
      .send({ name: 'billing-api', url: targetUrl, environment: 'staging' });
    expect(res.status).toBe(200);
    expect(res.body.service.environment).toBe('staging');
  });

  test('health check marks a reachable service as up', async () => {
    const res = await request(app)
      .post(`/api/services/${serviceId}/check`)
      .set(auth(devToken));
    expect(res.status).toBe(200);
    expect(res.body.service.status).toBe('up');
    expect(res.body.service.responseTimeMs).toBeDefined();
    expect(res.body.service.lastCheckedAt).toBeDefined();
  });

  test('health check marks an unreachable service as down', async () => {
    const created = await request(app)
      .post('/api/services')
      .set(auth(devToken))
      .send({ name: 'dead-service', url: 'http://127.0.0.1:1' });
    const res = await request(app)
      .post(`/api/services/${created.body.service._id}/check`)
      .set(auth(devToken));
    expect(res.status).toBe(200);
    expect(res.body.service.status).toBe('down');
  });

  test('developer gets 403 on delete', async () => {
    const res = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set(auth(devToken));
    expect(res.status).toBe(403);
  });

  test('admin can delete a service', async () => {
    const res = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set(auth(adminToken));
    expect(res.status).toBe(200);

    const after = await request(app)
      .get(`/api/services/${serviceId}`)
      .set(auth(adminToken));
    expect(after.status).toBe(404);
  });
});