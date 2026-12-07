import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex.js';
import { COMPLAINT_CATEGORIES } from '../db/schema.js';
import { fromDb, toDb } from '../db/time.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, HttpError, parse } from '../middleware/errors.js';

export const complaintsRouter = Router();
complaintsRouter.use(authenticate, requireRole('RESIDENT', 'MANAGER'));

function map(row: any) {
  return {
    id: row.id,
    category: row.category,
    description: row.description,
    status: row.status,
    managerNote: row.manager_note,
    raisedBy: row.user_name,
    flatNo: row.flat_no,
    createdAt: fromDb(row.created_at),
    resolvedAt: fromDb(row.resolved_at),
  };
}

const base = () =>
  db('complaints as c').join('users as u', 'u.id', 'c.user_id').select('c.*', 'u.name as user_name', 'u.flat_no');

complaintsRouter.get(
  '/',
  ah(async (req, res) => {
    const user = req.user!;
    const q = base().where('c.society_id', user.societyId).orderBy('c.created_at', 'desc');
    // residents see their own tickets, managers see every ticket in the society
    if (user.role === 'RESIDENT') q.where('c.user_id', user.id);
    res.json((await q).map(map));
  }),
);

const createSchema = z.object({
  category: z.enum(COMPLAINT_CATEGORIES),
  description: z.string().trim().min(10, 'Please describe the issue in at least 10 characters').max(500),
});

complaintsRouter.post(
  '/',
  requireRole('RESIDENT'),
  ah(async (req, res) => {
    const input = parse(createSchema, req.body);
    const [id] = await db('complaints').insert({
      society_id: req.user!.societyId,
      user_id: req.user!.id,
      category: input.category,
      description: input.description,
      status: 'OPEN',
      created_at: toDb(),
    });
    res.status(201).json(map(await base().where('c.id', id).first()));
  }),
);

const updateSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'RESOLVED']),
  managerNote: z.string().trim().max(255).optional(),
});

complaintsRouter.patch(
  '/:id',
  requireRole('MANAGER'),
  ah(async (req, res) => {
    const id = parse(z.coerce.number().int().positive(), req.params.id);
    const input = parse(updateSchema, req.body);
    const row = await db('complaints').where({ id, society_id: req.user!.societyId }).first();
    if (!row) throw new HttpError(404, 'Complaint not found');
    if (row.status === 'RESOLVED') throw new HttpError(409, 'Complaint is already resolved');
    await db('complaints')
      .where({ id })
      .update({
        status: input.status,
        manager_note: input.managerNote ?? row.manager_note,
        resolved_at: input.status === 'RESOLVED' ? toDb() : null,
      });
    res.json(map(await base().where('c.id', id).first()));
  }),
);
