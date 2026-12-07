import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, login, resetDb, USERS } from './helpers.js';

let manager: string;
let resident: string;
let bwssb: string;
let reddy: string;
let bwssbVendorId: number;
let reddyVendorId: number;

const tomorrow = () => new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

beforeAll(async () => {
  await resetDb();
  [manager, resident, bwssb, reddy] = await Promise.all([login(USERS.manager), login(USERS.resident), login(USERS.bwssb), login(USERS.reddy)]);
  const vendors = await request(app).get('/api/vendors').set('Authorization', `Bearer ${manager}`);
  bwssbVendorId = vendors.body.find((v: any) => v.type === 'BWSSB_SANCHARI_CAUVERY').id;
  reddyVendorId = vendors.body.find((v: any) => v.name.startsWith('Reddy')).id;
});

describe('vendor quotes', () => {
  it('ranks quotes cheapest first and flags overpricing vs the BWSSB benchmark', async () => {
    const res = await request(app).get('/api/vendors/quotes?capacityL=12000').set('Authorization', `Bearer ${manager}`);
    expect(res.status).toBe(200);
    expect(res.body.distanceKm).toBe(4.5);
    const [cheapest, , priciest] = res.body.quotes;
    expect(cheapest).toMatchObject({ type: 'BWSSB_SANCHARI_CAUVERY', quotedPrice: 1500, benchmarkPrice: 1500, flag: 'FAIR' });
    expect(priciest).toMatchObject({ vendorName: 'Reddy Aqua Tankers', flag: 'GOUGING' });
  });

  it('validates tanker size and is manager-only', async () => {
    expect((await request(app).get('/api/vendors/quotes?capacityL=9000').set('Authorization', `Bearer ${manager}`)).status).toBe(400);
    expect((await request(app).get('/api/vendors/quotes?capacityL=12000').set('Authorization', `Bearer ${resident}`)).status).toBe(403);
  });
});

describe('booking lifecycle', () => {
  let bookingId: number;
  let otp: string;

  it('manager creates a booking with a gate OTP', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${manager}`)
      .send({ vendorId: bwssbVendorId, capacityL: 12000, slotDate: tomorrow(), slotWindow: 'EVENING' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'REQUESTED', quotedPrice: 1500, flag: 'FAIR' });
    expect(res.body.deliveryOtp).toMatch(/^\d{6}$/);
    bookingId = res.body.id;
    otp = res.body.deliveryOtp;
  });

  it('blocks residents from booking and rejects past dates / duplicate slots', async () => {
    const body = { vendorId: bwssbVendorId, capacityL: 12000, slotDate: tomorrow(), slotWindow: 'EVENING' };
    expect((await request(app).post('/api/bookings').set('Authorization', `Bearer ${resident}`).send(body)).status).toBe(403);
    expect((await request(app).post('/api/bookings').set('Authorization', `Bearer ${manager}`).send(body)).status).toBe(409);
    const past = await request(app).post('/api/bookings').set('Authorization', `Bearer ${manager}`).send({ ...body, slotDate: '2020-01-01' });
    expect(past.status).toBe(400);
    const size = await request(app).post('/api/bookings').set('Authorization', `Bearer ${manager}`).send({ ...body, vendorId: reddyVendorId, capacityL: 4000 });
    expect(size.status).toBe(400);
  });

  it('hides the OTP from the vendor and from other vendors entirely', async () => {
    const mine = await request(app).get(`/api/bookings/${bookingId}`).set('Authorization', `Bearer ${bwssb}`);
    expect(mine.status).toBe(200);
    expect(mine.body.deliveryOtp).toBeUndefined();
    const other = await request(app).get(`/api/bookings/${bookingId}`).set('Authorization', `Bearer ${reddy}`);
    expect(other.status).toBe(404);
  });

  it('enforces the state machine', async () => {
    const auth = { Authorization: `Bearer ${bwssb}` };
    const early = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'DISPATCH' });
    expect(early.status).toBe(409);
    const badPlate = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'ACCEPT', driverName: 'Manju', vehicleNo: 'MH12AB1234' });
    expect(badPlate.status).toBe(400);
    const accept = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'ACCEPT', driverName: 'Manju', vehicleNo: 'ka53ab1234' });
    expect(accept.body).toMatchObject({ status: 'ACCEPTED', vehicleNo: 'KA53AB1234' });
    const managerDispatch = await request(app).patch(`/api/bookings/${bookingId}/status`).set('Authorization', `Bearer ${manager}`).send({ action: 'DISPATCH' });
    expect(managerDispatch.status).toBe(403);
    expect((await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'DISPATCH' })).body.status).toBe('DISPATCHED');
  });

  it('only marks delivered with the correct OTP, then updates the sump forecast', async () => {
    const auth = { Authorization: `Bearer ${bwssb}` };
    const before = await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${manager}`);
    const wrong = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'DELIVER', otp: otp === '000000' ? '111111' : '000000' });
    expect(wrong.status).toBe(400);
    const ok = await request(app).patch(`/api/bookings/${bookingId}/status`).set(auth).send({ action: 'DELIVER', otp });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('DELIVERED');
    expect(ok.body.deliveredAt).toBeTruthy();
    const after = await request(app).get('/api/societies/1/dashboard').set('Authorization', `Bearer ${manager}`);
    // 12 kL delivered after the last reading moves from "incoming" into the sump
    expect(after.body.forecast.currentLevelL).toBe(before.body.forecast.currentLevelL + 12000);
    expect(after.body.spend.deliveries).toBeGreaterThanOrEqual(before.body.spend.deliveries);
  });

  it('lets the manager cancel a requested booking but not a delivered one', async () => {
    const created = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${manager}`)
      .send({ vendorId: reddyVendorId, capacityL: 6000, slotDate: tomorrow(), slotWindow: 'MORNING' });
    const cancel = await request(app).patch(`/api/bookings/${created.body.id}/status`).set('Authorization', `Bearer ${manager}`).send({ action: 'CANCEL', reason: 'Found cheaper BWSSB slot' });
    expect(cancel.body.status).toBe('CANCELLED');
    const again = await request(app).patch(`/api/bookings/${bookingId}/status`).set('Authorization', `Bearer ${manager}`).send({ action: 'CANCEL' });
    expect(again.status).toBe(409);
  });

  it('scopes booking lists by role', async () => {
    const vendorList = await request(app).get('/api/bookings').set('Authorization', `Bearer ${reddy}`);
    expect(vendorList.body.every((b: any) => b.vendorName === 'Reddy Aqua Tankers')).toBe(true);
    expect(vendorList.body.some((b: any) => b.societyName === 'Kalkere Lakeview Apartments')).toBe(true);
    const residentList = await request(app).get('/api/bookings?status=ACTIVE').set('Authorization', `Bearer ${resident}`);
    expect(residentList.body.every((b: any) => b.societyName === 'Varthur Greens Residency' && b.deliveryOtp === undefined)).toBe(true);
  });
});
