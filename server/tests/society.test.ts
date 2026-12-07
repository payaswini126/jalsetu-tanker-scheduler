import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, login, resetDb, USERS } from './helpers.js';

let manager: string;
let resident: string;
let otherManager: string;
let vendor: string;

beforeAll(async () => {
  await resetDb();
  [manager, resident, otherManager, vendor] = await Promise.all([
    login(USERS.manager),
    login(USERS.resident),
    login(USERS.otherManager),
    login(USERS.lakshmi),
  ]);
});

describe('society dashboard', () => {
  it('returns forecast, spend and upcoming deliveries for members', async () => {
    const res = await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${resident}`);
    expect(res.status).toBe(200);
    expect(res.body.forecast.avgDailyConsumptionL).toBeGreaterThan(40000);
    expect(['CRITICAL', 'BOOK_NOW', 'PLAN_AHEAD']).toContain(res.body.forecast.urgency);
    expect(res.body.spend.deliveries).toBeGreaterThan(0);
    expect(res.body.upcomingDeliveries.length).toBeGreaterThan(0);
    expect(res.body.society.joinCode).toBeUndefined(); // only managers see the join code
  });

  it('shows the join code to the manager', async () => {
    const res = await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${manager}`);
    expect(res.body.society.joinCode).toBe('VGR2026');
  });

  it('blocks other societies and vendors', async () => {
    expect((await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${otherManager}`)).status).toBe(403);
    expect((await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${vendor}`)).status).toBe(403);
  });
});

describe('sump readings', () => {
  it('lets the manager log a reading and returns a fresh forecast', async () => {
    const res = await request(app).post('/api/societies/1/readings').set('Authorization', `Bearer ${manager}`).send({ levelL: 170000 });
    expect(res.status).toBe(201);
    expect(res.body.forecast.currentLevelL).toBe(170000);
    expect(res.body.forecast.urgency).toBe('PLAN_AHEAD');
  });

  it('validates readings', async () => {
    const auth = { Authorization: `Bearer ${manager}` };
    expect((await request(app).post('/api/societies/1/readings').set(auth).send({ levelL: -5 })).status).toBe(400);
    expect((await request(app).post('/api/societies/1/readings').set(auth).send({ levelL: 999999 })).status).toBe(400);
    const future = new Date(Date.now() + 86400000).toISOString();
    expect((await request(app).post('/api/societies/1/readings').set(auth).send({ levelL: 1000, recordedAt: future })).status).toBe(400);
    expect((await request(app).post('/api/societies/1/readings').set('Authorization', `Bearer ${resident}`).send({ levelL: 1000 })).status).toBe(403);
  });
});

describe('complaints', () => {
  it('residents raise tickets and see only their own', async () => {
    const created = await request(app)
      .post('/api/complaints')
      .set('Authorization', `Bearer ${resident}`)
      .send({ category: 'TANKER_DELAY', description: 'Evening tanker did not arrive, sump alarm going off.' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ status: 'OPEN', flatNo: 'B-704' });
    const mine = await request(app).get('/api/complaints').set('Authorization', `Bearer ${resident}`);
    expect(mine.body.every((c: any) => c.flatNo === 'B-704')).toBe(true);
    const all = await request(app).get('/api/complaints').set('Authorization', `Bearer ${manager}`);
    expect(all.body.length).toBeGreaterThan(mine.body.length);
  });

  it('validates input and lets only managers resolve', async () => {
    const short = await request(app).post('/api/complaints').set('Authorization', `Bearer ${resident}`).send({ category: 'NO_WATER', description: 'help' });
    expect(short.status).toBe(400);
    const list = await request(app).get('/api/complaints').set('Authorization', `Bearer ${manager}`);
    const open = list.body.find((c: any) => c.status === 'OPEN');
    expect((await request(app).patch(`/api/complaints/${open.id}`).set('Authorization', `Bearer ${resident}`).send({ status: 'RESOLVED' })).status).toBe(403);
    const resolved = await request(app).patch(`/api/complaints/${open.id}`).set('Authorization', `Bearer ${manager}`).send({ status: 'RESOLVED', managerNote: 'Tanker rerouted, arrived 9 pm.' });
    expect(resolved.body).toMatchObject({ status: 'RESOLVED', managerNote: 'Tanker rerouted, arrived 9 pm.' });
    expect((await request(app).patch(`/api/complaints/${open.id}`).set('Authorization', `Bearer ${manager}`).send({ status: 'IN_PROGRESS' })).status).toBe(409);
  });

  it('vendors cannot access complaints', async () => {
    expect((await request(app).get('/api/complaints').set('Authorization', `Bearer ${vendor}`)).status).toBe(403);
  });
});
