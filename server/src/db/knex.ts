import fs from 'node:fs';
import path from 'node:path';
import knexFactory, { Knex } from 'knex';
import { config } from '../config.js';

function buildKnex(): Knex {
  if (config.db.client === 'mysql') {
    return knexFactory({
      client: 'mysql2',
      connection: config.db.mysqlUrl
        ? { uri: config.db.mysqlUrl, timezone: 'Z', dateStrings: true }
        : { ...config.db.mysql, timezone: 'Z', dateStrings: true },
      // keep the pool small: every serverless instance opens its own connections
      pool: { min: 0, max: config.db.mysqlUrl || process.env.VERCEL ? 2 : 10 },
    });
  }
  const file = config.db.sqliteFile;
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  return knexFactory({
    client: 'better-sqlite3',
    connection: { filename: file },
    useNullAsDefault: true,
    // one connection keeps :memory: databases shared across queries
    pool: { min: 1, max: 1 },
  });
}

export const db = buildKnex();
