import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex.js';
import { toDb } from '../db/time.js';
import { assertSocietyAccess, authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, parse } from '../middleware/errors.js';
import { getSociety, monthlySpend, societyForecast } from '../services/societyData.js';

export const societiesRouter = Router();
societiesRouter.use(authenticate);

const idParam = z.object({ id: z.coerce.number().int().positive() });

societiesRouter.get(
  '/:id/dashboard',
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    assertSocietyAccess(req.user!, id);
    const { society, readings, forecast, lastReadingAt } = await societyForecast(id);
    const spend = await monthlySpend(id, society.flats);
    const [openComplaints, upcoming] = await Promise.all([
      db('complaints').where('society_id', id).whereNot('status', 'RESOLVED').count({ n: '*' }).first(),
      db('bookings as b')
        .join('vendors as v', 'v.id', 'b.vendor_id')
        .where('b.society_id', id)
        .whereIn('b.status', ['REQUESTED', 'ACCEPTED', 'DISPATCHED'])
        .orderBy('b.slot_date', 'asc')
        .select('b.id', 'b.capacity_l', 'b.slot_date', 'b.slot_window', 'b.status', 'v.name as vendor_name'),
    ]);
    const { joinCode, ...publicSociety } = society;
    res.json({
      society: req.user!.role === 'MANAGER' ? society : publicSociety,
      forecast,
      lastReadingAt,
      readings,
      spend,
      openComplaints: Number(openComplaints?.n ?? 0),
      upcomingDeliveries: upcoming.map((u) => ({
        id: u.id,
        capacityL: Number(u.capacity_l),
        slotDate: String(u.slot_date).slice(0, 10),
        slotWindow: u.slot_window,
        status: u.status,
        vendorName: u.vendor_name,
      })),
    });
  }),
);

const readingSchema = z.object({
  levelL: z.number().int().nonnegative(),
  recordedAt: z.string().datetime().optional(),
});

societiesRouter.post(
  '/:id/readings',
  requireRole('MANAGER'),
  ah(async (req, res) => {
    const { id } = parse(idParam, req.params);
    assertSocietyAccess(req.user!, id);
    const input = parse(readingSchema, req.body);
    const society = await getSociety(id);
    if (input.levelL > society.sumpCapacityL) {
      throw new HttpError(400, `Level cannot exceed sump capacity (${society.sumpCapacityL} L)`);
    }
    const recordedAt = input.recordedAt ? new Date(input.recordedAt) : new Date();
    if (recordedAt.getTime() > Date.now() + 5 * 60000) throw new HttpError(400, 'Reading cannot be in the future');
    const [readingId] = await db('sump_readings').insert({
      society_id: id,
      level_l: input.levelL,
      recorded_at: toDb(recordedAt),
      recorded_by: req.user!.id,
    });
    const { forecast } = await societyForecast(id);
    res.status(201).json({ id: readingId, forecast });
  }),
);
