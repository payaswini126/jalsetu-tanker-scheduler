import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db/knex.js';
import { createSchema } from './db/schema.js';
import { seed } from './db/seed.js';

async function main() {
  await createSchema(db);
  const users = await db('users').count({ n: '*' }).first();
  if (Number(users?.n ?? 0) === 0) {
    console.log('Empty database, loading demo seed data…');
    await seed(db);
  }
  createApp().listen(config.port, () => {
    console.log(`JalSetu API on http://localhost:${config.port} (db: ${config.db.client})`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
