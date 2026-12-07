import request from 'supertest';
import { createApp } from '../src/app.js';
import { db } from '../src/db/knex.js';
import { createSchema, dropSchema } from '../src/db/schema.js';
import { DEMO_PASSWORD, seed } from '../src/db/seed.js';

export const app = createApp();

export async function resetDb() {
  await dropSchema(db);
  await createSchema(db);
  await seed(db);
}

export async function login(email: string, password = DEMO_PASSWORD): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token as string;
}

export const USERS = {
  manager: 'manager@varthurgreens.in',
  resident: 'resident@varthurgreens.in',
  otherManager: 'manager@kalkerelakeview.in',
  bwssb: 'dispatch@sancharicauvery.in',
  lakshmi: 'owner@srilakshmiwater.in',
  reddy: 'ops@reddyaqua.in',
};
