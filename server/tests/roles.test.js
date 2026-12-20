const request = require('supertest');
const app = require('../server');

describe('Role authorization', () => {
  test('rejects /me without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});