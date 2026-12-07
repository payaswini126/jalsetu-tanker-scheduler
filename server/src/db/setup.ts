/** `npm run db:setup` — creates tables and loads demo data. Pass --reset to wipe first. */
import { db } from './knex.js';
import { createSchema, dropSchema } from './schema.js';
import { seed } from './seed.js';

async function main() {
  const reset = process.argv.includes('--reset');
  if (reset) await dropSchema(db);
  await createSchema(db);
  const users = await db('users').count({ n: '*' }).first();
  if (Number(users?.n ?? 0) === 0) {
    await seed(db);
    console.log('Database ready with demo data.');
  } else {
    console.log('Database already set up (use --reset to reseed).');
  }
  await db.destroy();
}

main().catch(async (err) => {
  console.error(err);
  await db.destroy();
  process.exit(1);
});
