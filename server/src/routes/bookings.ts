import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex.js';
import { BookingStatus } from '../db/schema.js';
import { fromDb, toDb } from '../db/time.js';
import { AuthUser, authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, parse } from '../middleware/errors.js';
import { checkPrice, priceFor, TANKER_CAPACITIES } from '../services/pricing.js';
import { getSociety } from '../services/societyData.js';

export const bookingsRouter = Router();
bookingsRouter.use(authenticate);

const ACTIVE: BookingStatus[] = ['REQUESTED', 'ACCEPTED', 'DISPATCHED'];

function todayIst(): string {
  return new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
}

function mapBooking(row: any, viewer: AuthUser) {
  const capacityL = Number(row.capacity_l);
  const distanceKm = Number(row.distance_km);
  return {
    id: row.id,
    societyId: row.society_id,
    societyName: row.society_name,
    locality: row.locality,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
    vendorType: row.vendor_type,
    capacityL,
    distanceKm,
    slotDate: String(row.slot_date).slice(0, 10),
    slotWindow: row.slot_window,
    status: row.status as BookingStatus,
    driverName: row.driver_name,
    vehicleNo: row.vehicle_no,
    notes: row.notes,
    createdAt: fromDb(row.created_at),
    deliveredAt: fromDb(row.delivered_at),
    ...checkPrice(Number(row.quoted_price), capacityL, distanceKm),
    // the gate OTP is only shown to the society manager, never to the vendor
    ...(viewer.role === 'MANAGER' ? { deliveryOtp: row.delivery_otp } : {}),
  };
}

function baseQuery() {
  return db('bookings as b')
    .join('vendors as v', 'v.id', 'b.vendor_id')
    .join('societies as s', 's.id', 'b.society_id')
    .select('b.*', 'v.name as vendor_name', 'v.type as vendor_type', 's.name as society_name', 's.locality');
}

async function loadForViewer(id: number, user: AuthUser) {
  const row = await baseQuery().where('b.id', id).first();
  if (!row) throw new HttpError(404, 'Booking not found');
  const allowed =
    (user.role === 'VENDOR' && row.vendor_id === user.vendorId) ||
    (user.role !== 'VENDOR' && row.society_id === user.societyId);
  if (!allowed) throw new HttpError(404, 'Booking not found');
  return row;
}

const listQuery = z.object({ status: z.enum(['REQUESTED', 'ACCEPTED', 'DISPATCHED', 'DELIVERED', 'REJECTED', 'CANCELLED', 'ACTIVE']).optional() });

bookingsRouter.get(
  '/',
  ah(async (req, res) => {
    const { status } = parse(listQuery, req.query);
    const user = req.user!;
    const q = baseQuery().orderBy('b.slot_date', 'desc').orderBy('b.id', 'desc').limit(200);
    if (user.role === 'VENDOR') q.where('b.vendor_id', user.vendorId);
    else q.where('b.society_id', user.societyId);
    if (status === 'ACTIVE') q.whereIn('b.status', ACTIVE);
    else if (status) q.where('b.status', status);
    const rows = await q;
    res.json(rows.map((r) => mapBooking(r, user)));
  }),
);

bookingsRouter.get(
  '/:id',
  ah(async (req, res) => {
    const id = parse(z.coerce.number().int().positive(), req.params.id);
    res.json(mapBooking(await loadForViewer(id, req.user!), req.user!));
  }),
);

const createSchema = z.object({
  vendorId: z.number().int().positive(),
  capacityL: z
    .number()
    .int()
    .refine((c) => TANKER_CAPACITIES.includes(c), { message: `capacityL must be one of ${TANKER_CAPACITIES.join(', ')}` }),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'slotDate must be YYYY-MM-DD'),
  slotWindow: z.enum(['MORNING', 'AFTERNOON', 'EVENING']),
  distanceKm: z.number().min(0).max(50).optional(),
  notes: z.string().trim().max(255).optional(),
});

bookingsRouter.post(
  '/',
  requireRole('MANAGER'),
  ah(async (req, res) => {
    const input = parse(createSchema, req.body);
    const user = req.user!;
    const society = await getSociety(user.societyId!);
    if (input.slotDate < todayIst()) throw new HttpError(400, 'slotDate cannot be in the past');
    const rate = await db('vendor_rates').where({ vendor_id: input.vendorId, capacity_l: input.capacityL }).first();
    if (!rate) throw new HttpError(400, 'This vendor does not offer that tanker size');
    const clash = await db('bookings')
      .where({ society_id: society.id, vendor_id: input.vendorId, slot_date: input.slotDate, slot_window: input.slotWindow })
      .whereIn('status', ACTIVE)
      .first();
    if (clash) throw new HttpError(409, 'An active booking with this vendor already exists for that slot');
    const distanceKm = input.distanceKm ?? society.distanceToCauveryPointKm;
    const quoted = priceFor(Number(rate.base_price), Number(rate.per_km_beyond_2km), distanceKm);
    const check = checkPrice(quoted, input.capacityL, distanceKm);
    const [id] = await db('bookings').insert({
      society_id: society.id,
      vendor_id: input.vendorId,
      capacity_l: input.capacityL,
      distance_km: distanceKm,
      quoted_price: quoted,
      benchmark_price: check.benchmarkPrice,
      slot_date: input.slotDate,
      slot_window: input.slotWindow,
      status: 'REQUESTED',
      delivery_otp: String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'),
      notes: input.notes ?? null,
      created_by: user.id,
      created_at: toDb(),
    });
    res.status(201).json(mapBooking(await loadForViewer(id, user), user));
  }),
);

const transitionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ACCEPT'), driverName: z.string().trim().min(2).max(80), vehicleNo: z.string().trim().regex(/^KA[ -]?\d{2}[ -]?[A-Z]{1,2}[ -]?\d{4}$/i, 'vehicleNo must be a Karnataka registration, e.g. KA-53-AB-1234') }),
  z.object({ action: z.literal('REJECT'), reason: z.string().trim().min(3).max(255) }),
  z.object({ action: z.literal('DISPATCH') }),
  z.object({ action: z.literal('DELIVER'), otp: z.string().regex(/^\d{6}$/, 'otp must be 6 digits') }),
  z.object({ action: z.literal('CANCEL'), reason: z.string().trim().max(255).optional() }),
]);

const RULES: Record<string, { role: 'VENDOR' | 'MANAGER'; from: BookingStatus[]; to: BookingStatus }> = {
  ACCEPT: { role: 'VENDOR', from: ['REQUESTED'], to: 'ACCEPTED' },
  REJECT: { role: 'VENDOR', from: ['REQUESTED'], to: 'REJECTED' },
  DISPATCH: { role: 'VENDOR', from: ['ACCEPTED'], to: 'DISPATCHED' },
  DELIVER: { role: 'VENDOR', from: ['DISPATCHED'], to: 'DELIVERED' },
  CANCEL: { role: 'MANAGER', from: ['REQUESTED', 'ACCEPTED'], to: 'CANCELLED' },
};

/** Single state-machine endpoint: REQUESTED → ACCEPTED → DISPATCHED → DELIVERED (OTP-verified). */
bookingsRouter.patch(
  '/:id/status',
  requireRole('VENDOR', 'MANAGER'),
  ah(async (req, res) => {
    const id = parse(z.coerce.number().int().positive(), req.params.id);
    const input = parse(transitionSchema, req.body);
    const user = req.user!;
    const rule = RULES[input.action];
    if (user.role !== rule.role) throw new HttpError(403, `Only a ${rule.role.toLowerCase()} can ${input.action.toLowerCase()} a booking`);
    const row = await loadForViewer(id, user);
    if (!rule.from.includes(row.status)) {
      throw new HttpError(409, `Cannot ${input.action.toLowerCase()} a booking that is ${row.status}`);
    }
    const patch: Record<string, unknown> = { status: rule.to };
    if (input.action === 'ACCEPT') {
      patch.driver_name = input.driverName;
      patch.vehicle_no = input.vehicleNo.toUpperCase();
    }
    if (input.action === 'REJECT') patch.notes = `Rejected: ${input.reason}`;
    if (input.action === 'CANCEL' && input.reason) patch.notes = `Cancelled: ${input.reason}`;
    if (input.action === 'DELIVER') {
      const a = Buffer.from(input.otp);
      const b = Buffer.from(String(row.delivery_otp));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(400, 'Delivery OTP does not match');
      patch.delivered_at = toDb();
    }
    // optimistic concurrency: only update if status hasn't changed underneath us
    const updated = await db('bookings').where({ id, status: row.status }).update(patch);
    if (!updated) throw new HttpError(409, 'Booking was updated by someone else, refresh and retry');
    res.json(mapBooking(await loadForViewer(id, user), user));
  }),
);
