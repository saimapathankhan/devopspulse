const request = require('supertest');
const app = require('../server');
const Incident = require('../models/Incident');

describe('AI suggestion', () => {
  let token;
  let incidentId;
  const realFetch = global.fetch;
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'aiuser', email: 'aiuser@example.com', password: 'secret123' });
    token = reg.body.token;

    const svc = await request(app)
      .post('/api/services')
      .set(auth())
      .send({ name: 'ai-svc', url: 'http://127.0.0.1:1', environment: 'prod' });

    const incident = await Incident.create({
      service: svc.body.service._id,
      title: 'ai-svc is down',
      severity: 'high',
      source: 'auto',
    });
    incidentId = incident._id.toString();
  });

  afterEach(() => {
    global.fetch = realFetch;
    delete process.env.GEMINI_API_KEY;
  });

  test('requires a token', async () => {
    const res = await request(app).post(`/api/incidents/${incidentId}/suggest`);
    expect(res.status).toBe(401);
  });

  test('returns 503 when the API key is not configured', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await request(app).post(`/api/incidents/${incidentId}/suggest`).set(auth());
    expect(res.status).toBe(503);
  });

  test('returns the suggestion text from Gemini', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: 'Check the deployment logs.' }] } }],
      }),
    });

    const res = await request(app).post(`/api/incidents/${incidentId}/suggest`).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.suggestion).toBe('Check the deployment logs.');

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('generateContent');
    expect(options.headers['x-goog-api-key']).toBe('test-key');
    expect(options.body).toContain('ai-svc is down');
  });

  test('returns 502 when Gemini responds with an error', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });

    const res = await request(app).post(`/api/incidents/${incidentId}/suggest`).set(auth());
    expect(res.status).toBe(502);
  });

  test('returns 502 when the network call fails', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    global.fetch = jest.fn().mockRejectedValue(new Error('network down'));

    const res = await request(app).post(`/api/incidents/${incidentId}/suggest`).set(auth());
    expect(res.status).toBe(502);
  });

  test('returns 404 for an unknown incident', async () => {
    const res = await request(app)
      .post('/api/incidents/64b64b64b64b64b64b64b64b/suggest')
      .set(auth());
    expect(res.status).toBe(404);
  });
});