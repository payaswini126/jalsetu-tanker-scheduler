import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/knex.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ah, parse } from '../middleware/errors.js';
import { checkPrice, priceFor, TANKER_CAPACITIES } from '../services/pricing.js';
import { getSociety } from '../services/societyData.js';

export const vendorsRouter = Router();
vendorsRouter.use(authenticate);

const quoteQuery = z.object({
  capacityL: z.coerce
    .number()
    .int()
    .refine((c) => TANKER_CAPACITIES.includes(c), { message: `capacityL must be one of ${TANKER_CAPACITIES.join(', ')}` }),
  distanceKm: z.coerce.number().min(0).max(50).optional(),
});

/** Ranked quotes for a tanker size, each checked against the BWSSB benchmark. */
vendorsRouter.get(
  '/quotes',
  requireRole('MANAGER'),
  ah(async (req, res) => {
    const q = parse(quoteQuery, req.query);
    const society = await getSociety(req.user!.societyId!);
    const distanceKm = q.distanceKm ?? society.distanceToCauveryPointKm;
    const rows = await db('vendor_rates as r')
      .join('vendors as v', 'v.id', 'r.vendor_id')
      .where('r.capacity_l', q.capacityL)
      .select('v.id', 'v.name', 'v.type', 'v.phone', 'v.water_source', 'v.bis_certified', 'v.service_localities', 'r.base_price', 'r.per_km_beyond_2km');
    const quotes = rows
      .map((r) => {
        const quoted = priceFor(Number(r.base_price), Number(r.per_km_beyond_2km), distanceKm);
        return {
          vendorId: r.id,
          vendorName: r.name,
          type: r.type,
          phone: r.phone,
          waterSource: r.water_source,
          bisCertified: Boolean(r.bis_certified),
          servesLocality: String(r.service_localities).toLowerCase().includes(society.locality.toLowerCase()),
          capacityL: q.capacityL,
          distanceKm,
          ...checkPrice(quoted, q.capacityL, distanceKm),
        };
      })
      .sort((a, b) => a.quotedPrice - b.quotedPrice);
    res.json({ capacityL: q.capacityL, distanceKm, quotes });
  }),
);

vendorsRouter.get(
  '/',
  ah(async (_req, res) => {
    const vendors = await db('vendors').select('*').orderBy('name');
    const rates = await db('vendor_rates').select('*');
    res.json(
      vendors.map((v) => ({
        id: v.id,
        name: v.name,
        type: v.type,
        phone: v.phone,
        waterSource: v.water_source,
        bisCertified: Boolean(v.bis_certified),
        serviceLocalities: v.service_localities,
        rates: rates
          .filter((r) => r.vendor_id === v.id)
          .map((r) => ({ capacityL: Number(r.capacity_l), basePrice: Number(r.base_price), perKmBeyond2km: Number(r.per_km_beyond_2km) }))
          .sort((a, b) => a.capacityL - b.capacityL),
      })),
    );
  }),
);
