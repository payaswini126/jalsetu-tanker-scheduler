import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, login, resetDb, USERS } from './helpers.js';

beforeAll(resetDb);

describe('auth', () => {
  it('logs in with valid credentials and returns a JWT + profile', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: USERS.manager, password: 'Jalsetu@2026' });
    expect(res.status).toBe(200);
    expect(res.body.token).toMatch(/^ey/);
    expect(res.body.user).toMatchObject({ role: 'MANAGER', societyName: 'Varthur Greens Residency' });
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: USERS.manager, password: 'nope' });
    expect(res.status).toBe(401);
  });

  it('validates the login payload', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: any) => d.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('lets a resident register with the society join code', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Meera S', email: 'meera@example.com', password: 'water1234', flatNo: 'A-101', joinCode: 'vgr2026' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ role: 'RESIDENT', flatNo: 'A-101', societyName: 'Varthur Greens Residency' });
  });

  it('rejects duplicate emails, bad join codes and weak passwords', async () => {
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Meera S', email: 'meera@example.com', password: 'water1234', flatNo: 'A-101', joinCode: 'VGR2026' });
    expect(dup.status).toBe(409);
    const code = await request(app)
      .post('/api/auth/register')
      .send({ name: 'X Y', email: 'x@example.com', password: 'water1234', flatNo: 'A-1', joinCode: 'NOPE99' });
    expect(code.status).toBe(400);
    const weak = await request(app)
      .post('/api/auth/register')
      .send({ name: 'X Y', email: 'y@example.com', password: 'short', flatNo: 'A-1', joinCode: 'VGR2026' });
    expect(weak.status).toBe(400);
  });

  it('protects routes and returns the current user', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
    const token = await login(USERS.bwssb);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.body).toMatchObject({ role: 'VENDOR', vendorName: expect.stringContaining('Sanchari Cauvery') });
  });
});
