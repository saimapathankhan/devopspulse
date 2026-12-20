const request = require('supertest');
const app = require('../server');
const User = require('../models/User');

describe('Role authorization', () => {
  let devToken;
  let adminToken;

  beforeAll(async () => {
    // Register a normal developer
    const dev = await request(app)
      .post('/api/auth/register')
      .send({ username: 'roledev', email: 'roledev@example.com', password: 'secret123' });
    devToken = dev.body.token;

    // Create an admin directly in the DB (register can't make admins)
    await request(app)
      .post('/api/auth/register')
      .send({ username: 'roleadmin', email: 'roleadmin@example.com', password: 'secret123' });
    await User.updateOne({ email: 'roleadmin@example.com' }, { role: 'admin' });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'roleadmin@example.com', password: 'secret123' });
    adminToken = login.body.token;
  });

  test('register ignores role field and creates a developer', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'sneaky', email: 'sneaky@example.com', password: 'secret123', role: 'admin' });
    expect(res.body.user.role).toBe('developer');
  });

  test('rejects admin route without a token', async () => {
    const res = await request(app).get('/api/admin/ping');
    expect(res.status).toBe(401);
  });

  test('developer gets 403 on admin route', async () => {
    const res = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${devToken}`);
    expect(res.status).toBe(403);
  });

  test('admin gets 200 on admin route', async () => {
    const res = await request(app)
      .get('/api/admin/ping')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});