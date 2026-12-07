import 'dotenv/config';

export type DbClient = 'sqlite' | 'mysql';

const env = process.env;

export const config = {
  port: Number(env.PORT ?? 4000),
  nodeEnv: env.NODE_ENV ?? 'development',
  jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: '12h',
  db: {
    client: (env.DB_CLIENT === 'mysql' ? 'mysql' : 'sqlite') as DbClient,
    sqliteFile: env.SQLITE_FILE ?? './data/jalsetu.sqlite',
    mysql: {
      host: env.MYSQL_HOST ?? '127.0.0.1',
      port: Number(env.MYSQL_PORT ?? 3306),
      user: env.MYSQL_USER ?? 'jalsetu',
      password: env.MYSQL_PASSWORD ?? 'jalsetu',
      database: env.MYSQL_DATABASE ?? 'jalsetu',
    },
  },
};

if (config.nodeEnv === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}
