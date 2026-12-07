import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db/knex.js';
import { toDb } from '../db/time.js';
import { authenticate, AuthUser, signToken } from '../middleware/auth.js';
import { ah, HttpError, parse } from '../middleware/errors.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password needs a letter')
    .regex(/[0-9]/, 'Password needs a number'),
  flatNo: z.string().trim().min(1).max(20),
  joinCode: z.string().trim().toUpperCase().min(4).max(12),
});

function toAuthUser(row: any): AuthUser {
  return { id: row.id, role: row.role, name: row.name, societyId: row.society_id ?? null, vendorId: row.vendor_id ?? null };
}

async function publicProfile(userId: number) {
  const row = await db('users as u')
    .leftJoin('societies as s', 's.id', 'u.society_id')
    .leftJoin('vendors as v', 'v.id', 'u.vendor_id')
    .select('u.id', 'u.name', 'u.email', 'u.role', 'u.flat_no', 'u.society_id', 'u.vendor_id', 's.name as society_name', 'v.name as vendor_name')
    .where('u.id', userId)
    .first();
  if (!row) throw new HttpError(404, 'User not found');
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    flatNo: row.flat_no,
    societyId: row.society_id,
    societyName: row.society_name,
    vendorId: row.vendor_id,
    vendorName: row.vendor_name,
  };
}

authRouter.post(
  '/login',
  ah(async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const row = await db('users').where({ email }).first();
    if (!row || !(await bcrypt.compare(password, row.password_hash))) throw new HttpError(401, 'Invalid email or password');
    res.json({ token: signToken(toAuthUser(row)), user: await publicProfile(row.id) });
  }),
);

/** Residents self-register with the join code their RWA shares. */
authRouter.post(
  '/register',
  ah(async (req, res) => {
    const input = parse(registerSchema, req.body);
    const society = await db('societies').where({ join_code: input.joinCode }).first();
    if (!society) throw new HttpError(400, 'Unknown society join code');
    if (await db('users').where({ email: input.email }).first()) throw new HttpError(409, 'Email already registered');
    const [id] = await db('users').insert({
      name: input.name,
      email: input.email,
      password_hash: await bcrypt.hash(input.password, 10),
      role: 'RESIDENT',
      society_id: society.id,
      flat_no: input.flatNo,
      created_at: toDb(),
    });
    const row = await db('users').where({ id }).first();
    res.status(201).json({ token: signToken(toAuthUser(row)), user: await publicProfile(row.id) });
  }),
);

authRouter.get(
  '/me',
  authenticate,
  ah(async (req, res) => {
    res.json(await publicProfile(req.user!.id));
  }),
);
