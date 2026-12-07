import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test', DB_CLIENT: 'sqlite', SQLITE_FILE: ':memory:', JWT_SECRET: 'test-secret' },
    pool: 'forks',
  },
});
