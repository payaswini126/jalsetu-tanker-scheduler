import { createApp } from './app.js';
import { config } from './config.js';
import { ensureDatabase } from './db/init.js';

async function main() {
  await ensureDatabase();
  createApp().listen(config.port, () => {
    console.log(`JalSetu API on http://localhost:${config.port} (db: ${config.db.client})`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
