import { config } from '../config.js';
import { db } from './knex.js';
import { createSchema } from './schema.js';
import { seed } from './seed.js';

let ready: Promise<void> | null = null;

/**
 * Creates the tables and loads the demo seed on first use. Memoised, so a
 * serverless instance runs it once per cold start however many requests arrive.
 */
export function ensureDatabase(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await createSchema(db);
      const users = await db('users').count({ n: '*' }).first();
      if (Number(users?.n ?? 0) === 0) {
        console.log(`Empty database (${config.db.client}), loading demo seed data…`);
        await seed(db);
      }
    })().catch((err) => {
      ready = null; // let the next request retry instead of caching the failure
      throw err;
    });
  }
  return ready;
}
