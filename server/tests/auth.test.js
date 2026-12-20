const request = require('supertest');
const app = require('../server');

describe('Auth API', () => {
  let token;

  test('registers a developer with valid data and returns a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'dev1', email: 'dev1@example.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('developer');
    token = res.body.token;
  });

  test('rejects invalid email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'dev2', email: 'not-an-email', password: 'secret123' });
    expect(res.status).toBe(400);
  });

  test('rejects duplicate registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'dev1', email: 'dev1@example.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dev1@example.com', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('logs in with wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dev1@example.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  test('returns protected /me with a valid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('dev1');
  });

  test('rejects /me without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});