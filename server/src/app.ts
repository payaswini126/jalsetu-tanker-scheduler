import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config.js';
import { ensureDatabase } from './db/init.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { bookingsRouter } from './routes/bookings.js';
import { complaintsRouter } from './routes/complaints.js';
import { societiesRouter } from './routes/societies.js';
import { vendorsRouter } from './routes/vendors.js';
import { SANCHARI_CAUVERY_TARIFF, FREE_RADIUS_KM } from './services/pricing.js';

export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  if (config.nodeEnv !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', db: config.db.client }));
  app.get('/api/benchmark', (_req, res) =>
    res.json({ source: 'BWSSB Sanchari Cauvery tariff, May 2025', freeRadiusKm: FREE_RADIUS_KM, tariff: SANCHARI_CAUVERY_TARIFF }),
  );
  app.use('/api/auth', authRouter);
  app.use('/api/societies', societiesRouter);
  app.use('/api/vendors', vendorsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/complaints', complaintsRouter);
  app.use('/api', notFound);

  // In production the API also serves the built React app.
  const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

/**
 * Vercel entrypoint, re-exported by the root api/index.ts (vercel.json rewrites /api/* there). On Vercel the Express app
 * runs as a function, so it is default-exported instead of calling listen(); the
 * database (schema + demo seed) is prepared lazily on the first request.
 * Local dev and Docker still start through src/index.ts.
 */
const vercelApp = express();
vercelApp.use((_req, res, next) => {
  ensureDatabase().then(
    () => next(),
    (err) => {
      console.error('Database init failed', err);
      res.status(503).json({ error: 'Database unavailable, please retry shortly' });
    },
  );
});
vercelApp.use(createApp());

export default vercelApp;
