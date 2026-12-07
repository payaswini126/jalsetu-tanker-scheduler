import { db } from '../db/knex.js';
import { fromDb, toDb } from '../db/time.js';
import { HttpError } from '../middleware/errors.js';
import { averageDailyConsumption, buildForecast, Delivery, Reading } from './forecast.js';

export async function getSociety(id: number) {
  const s = await db('societies').where({ id }).first();
  if (!s) throw new HttpError(404, 'Society not found');
  return {
    id: s.id as number,
    name: s.name as string,
    locality: s.locality as string,
    zone: s.zone as string,
    flats: Number(s.flats),
    sumpCapacityL: Number(s.sump_capacity_l),
    distanceToCauveryPointKm: Number(s.distance_to_cauvery_point_km),
    joinCode: s.join_code as string,
  };
}

export async function getReadings(societyId: number, days = 14): Promise<(Reading & { id: number })[]> {
  const since = toDb(new Date(Date.now() - days * 86400000));
  const rows = await db('sump_readings').where('society_id', societyId).andWhere('recorded_at', '>=', since).orderBy('recorded_at', 'asc');
  return rows.map((r) => ({ id: r.id, levelL: Number(r.level_l), recordedAt: fromDb(r.recorded_at)! }));
}

export async function getDeliveries(societyId: number, days = 14): Promise<Delivery[]> {
  const since = toDb(new Date(Date.now() - days * 86400000));
  const rows = await db('bookings')
    .where({ society_id: societyId, status: 'DELIVERED' })
    .andWhere('delivered_at', '>=', since)
    .select('capacity_l', 'delivered_at');
  return rows.map((r) => ({ capacityL: Number(r.capacity_l), deliveredAt: fromDb(r.delivered_at)! }));
}

export async function societyForecast(societyId: number) {
  const society = await getSociety(societyId);
  const [readings, deliveries] = await Promise.all([getReadings(societyId), getDeliveries(societyId)]);
  const incoming = await db('bookings')
    .where('society_id', societyId)
    .whereIn('status', ['ACCEPTED', 'DISPATCHED'])
    .sum({ total: 'capacity_l' })
    .first();
  const latest = readings[readings.length - 1];
  // tankers delivered after the last manual reading are added on top of it
  const deliveredSince = latest
    ? deliveries.filter((d) => +new Date(d.deliveredAt) > +new Date(latest.recordedAt)).reduce((s, d) => s + d.capacityL, 0)
    : 0;
  const forecast = buildForecast({
    currentLevelL: Math.min(society.sumpCapacityL, (latest?.levelL ?? 0) + deliveredSince),
    capacityL: society.sumpCapacityL,
    avgDailyConsumptionL: averageDailyConsumption(readings, deliveries),
    incomingL: Number(incoming?.total ?? 0),
  });
  return { society, readings, forecast, lastReadingAt: latest?.recordedAt ?? null };
}

/** Month-to-date tanker spend, split across flats. */
export async function monthlySpend(societyId: number, flats: number, now = new Date()) {
  const monthStart = toDb(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
  const rows = await db('bookings as b')
    .join('vendors as v', 'v.id', 'b.vendor_id')
    .where('b.society_id', societyId)
    .andWhere('b.status', 'DELIVERED')
    .andWhere('b.delivered_at', '>=', monthStart)
    .select('b.quoted_price', 'b.benchmark_price', 'b.capacity_l', 'v.type');
  const spend = rows.reduce((s, r) => s + Number(r.quoted_price), 0);
  const benchmark = rows.reduce((s, r) => s + Number(r.benchmark_price), 0);
  const litres = rows.reduce((s, r) => s + Number(r.capacity_l), 0);
  return {
    deliveries: rows.length,
    litres,
    spend,
    benchmarkSpend: benchmark,
    avoidableOverspend: Math.max(0, spend - benchmark),
    perFlat: flats > 0 ? Math.round(spend / flats) : 0,
    bwssbShareOfLitresPct: litres
      ? Math.round((rows.filter((r) => r.type === 'BWSSB_SANCHARI_CAUVERY').reduce((s, r) => s + Number(r.capacity_l), 0) / litres) * 100)
      : 0,
  };
}
