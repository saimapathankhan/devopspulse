const http = require('http');
const request = require('supertest');
const app = require('../server');
const User = require('../models/User');

describe('Incidents API', () => {
  let devToken;
  let adminToken;
  let devId;
  let targetServer;
  let targetUrl;
  let serviceId;
  let autoIncidentId;
  let manualIncidentId;

  const auth = (token) => ({ Authorization: `Bearer ${token}` });
  const checkService = (id) =>
    request(app).post(`/api/services/${id}/check`).set(auth(devToken));

  beforeAll(async () => {
    // Tiny local server acting as a healthy service.
    targetServer = http.createServer((_req, res) => {
      res.writeHead(200);
      res.end('ok');
    });
    await new Promise((resolve) => targetServer.listen(0, '127.0.0.1', resolve));
    targetUrl = `http://127.0.0.1:${targetServer.address().port}`;

    const dev = await request(app)
      .post('/api/auth/register')
      .send({ username: 'incdev', email: 'incdev@example.com', password: 'secret123' });
    devToken = dev.body.token;
    devId = dev.body.user.id;

    await request(app)
      .post('/api/auth/register')
      .send({ username: 'incadmin', email: 'incadmin@example.com', password: 'secret123' });
    await User.updateOne({ email: 'incadmin@example.com' }, { role: 'admin' });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'incadmin@example.com', password: 'secret123' });
    adminToken = login.body.token;

    // A prod service that points at a dead address.
    const svc = await request(app)
      .post('/api/services')
      .set(auth(devToken))
      .send({ name: 'incident-svc', url: 'http://127.0.0.1:1', environment: 'prod' });
    serviceId = svc.body.service._id;
  });

  afterAll(async () => {
    await new Promise((resolve) => targetServer.close(resolve));
  });

  test('rejects listing without a token', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
  });

  test('a down check opens an automatic high-severity incident', async () => {
    const check = await checkService(serviceId);
    expect(check.body.service.status).toBe('down');

    const res = await request(app)
      .get(`/api/incidents?service=${serviceId}&status=open`)
      .set(auth(devToken));
    expect(res.status).toBe(200);
    expect(res.body.incidents).toHaveLength(1);
    const incident = res.body.incidents[0];
    expect(incident.severity).toBe('high');
    expect(incident.source).toBe('auto');
    expect(incident.service.name).toBe('incident-svc');
    autoIncidentId = incident._id;
  });

  test('a second down check does not create a duplicate incident', async () => {
    await checkService(serviceId);
    const res = await request(app)
      .get(`/api/incidents?service=${serviceId}`)
      .set(auth(devToken));
    expect(res.body.incidents).toHaveLength(1);
  });

  test('developer can assign an incident', async () => {
    const res = await request(app)
      .put(`/api/incidents/${autoIncidentId}`)
      .set(auth(devToken))
      .send({ assignedTo: devId, severity: 'medium' });
    expect(res.status).toBe(200);
    const assigned = res.body.incident.assignedTo;
const assignedId = assigned && (assigned._id || assigned.id || assigned);
expect(assignedId).toBe(devId);
    expect(res.body.incident.severity).toBe('medium');
  });

  test('rejects invalid severity and unknown assignee', async () => {
    const badSeverity = await request(app)
      .put(`/api/incidents/${autoIncidentId}`)
      .set(auth(devToken))
      .send({ severity: 'critical' });
    expect(badSeverity.status).toBe(400);

    const badUser = await request(app)
      .put(`/api/incidents/${autoIncidentId}`)
      .set(auth(devToken))
      .send({ assignedTo: '64b64b64b64b64b64b64b64b' });
    expect(badUser.status).toBe(400);
  });

  test('developer can create a manual incident', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set(auth(devToken))
      .send({ service: serviceId, title: 'Slow responses reported', severity: 'low' });
    expect(res.status).toBe(201);
    expect(res.body.incident.status).toBe('open');
    expect(res.body.incident.source).toBe('manual');
    manualIncidentId = res.body.incident._id;
  });

  test('creating an incident for an unknown service returns 404', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set(auth(devToken))
      .send({ service: '64b64b64b64b64b64b64b64b', title: 'Ghost incident' });
    expect(res.status).toBe(404);
  });

  test('returns 400 for malformed id and 404 for unknown id', async () => {
    const bad = await request(app).get('/api/incidents/123').set(auth(devToken));
    expect(bad.status).toBe(400);

    const missing = await request(app)
      .get('/api/incidents/64b64b64b64b64b64b64b64b')
      .set(auth(devToken));
    expect(missing.status).toBe(404);
  });

  test('developer can resolve an incident', async () => {
    const res = await request(app)
      .post(`/api/incidents/${manualIncidentId}/resolve`)
      .set(auth(devToken));
    expect(res.status).toBe(200);
    expect(res.body.incident.status).toBe('resolved');
    expect(res.body.incident.resolvedAt).toBeDefined();
  });

  test('resolving twice returns 409', async () => {
    const res = await request(app)
      .post(`/api/incidents/${manualIncidentId}/resolve`)
      .set(auth(devToken));
    expect(res.status).toBe(409);
  });

  test('an up check auto-resolves the automatic incident', async () => {
    await request(app)
      .put(`/api/services/${serviceId}`)
      .set(auth(devToken))
      .send({ name: 'incident-svc', url: targetUrl, environment: 'prod' });

    const check = await checkService(serviceId);
    expect(check.body.service.status).toBe('up');

    const res = await request(app)
      .get(`/api/incidents/${autoIncidentId}`)
      .set(auth(devToken));
    expect(res.body.incident.status).toBe('resolved');
    expect(res.body.incident.resolvedAt).toBeDefined();
  });

  test('developer gets 403 on delete', async () => {
    const res = await request(app)
      .delete(`/api/incidents/${autoIncidentId}`)
      .set(auth(devToken));
    expect(res.status).toBe(403);
  });

  test('admin can delete an incident', async () => {
    const res = await request(app)
      .delete(`/api/incidents/${autoIncidentId}`)
      .set(auth(adminToken));
    expect(res.status).toBe(200);

    const after = await request(app)
      .get(`/api/incidents/${autoIncidentId}`)
      .set(auth(adminToken));
    expect(after.status).toBe(404);
  });

  test('deleting a service also deletes its incidents', async () => {
    const del = await request(app)
      .delete(`/api/services/${serviceId}`)
      .set(auth(adminToken));
    expect(del.status).toBe(200);

    const res = await request(app)
      .get(`/api/incidents?service=${serviceId}`)
      .set(auth(adminToken));
    expect(res.body.incidents).toHaveLength(0);
  });
});