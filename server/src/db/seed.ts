import bcrypt from 'bcryptjs';
import { Knex } from 'knex';
import { benchmarkPrice, priceFor } from '../services/pricing.js';
import { toDb } from './time.js';

export const DEMO_PASSWORD = 'Jalsetu@2026';

const HOUR = 3600000;
const DAY = 24 * HOUR;

/** Deterministic pseudo-random so demo data looks the same on every machine. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Demo data modelled on a tanker-dependent apartment community in Bengaluru's
 * Mahadevapura zone (Varthur/Whitefield belt). Society and vendor names are
 * fictional; tariffs for the BWSSB vendor follow the published Sanchari Cauvery
 * rates, private vendor rates follow 2026 news reports (₹1,600–₹2,500 per 12 kL).
 */
export async function seed(knex: Knex, now = new Date()): Promise<void> {
  const rand = rng(42);
  const hash = await bcrypt.hash(DEMO_PASSWORD, 8);

  const [greens] = await knex('societies').insert({
    name: 'Varthur Greens Residency',
    locality: 'Varthur',
    zone: 'Mahadevapura',
    flats: 240,
    sump_capacity_l: 180000,
    distance_to_cauvery_point_km: 4.5,
    join_code: 'VGR2026',
  });
  const [kalkere] = await knex('societies').insert({
    name: 'Kalkere Lakeview Apartments',
    locality: 'Kalkere',
    zone: 'East',
    flats: 96,
    sump_capacity_l: 80000,
    distance_to_cauvery_point_km: 2,
    join_code: 'KLA2026',
  });

  const vendors = [
    {
      name: 'BWSSB Sanchari Cauvery – Whitefield Connect Centre',
      type: 'BWSSB_SANCHARI_CAUVERY',
      phone: '1916',
      service_localities: 'Varthur, Whitefield, Kalkere, Mahadevapura, Marathahalli',
      water_source: 'Cauvery (treated, BIS-certified)',
      bis_certified: true,
      rates: 'BENCHMARK',
    },
    {
      name: 'Sri Lakshmi Water Suppliers',
      type: 'PRIVATE',
      phone: '+91 98450 11223',
      service_localities: 'Varthur, Gunjur, Sarjapur Road',
      water_source: 'Borewell (Gunjur)',
      bis_certified: false,
      rates: { 6000: 950, 12000: 1700 },
    },
    {
      name: 'Reddy Aqua Tankers',
      type: 'PRIVATE',
      phone: '+91 99000 45678',
      service_localities: 'Whitefield, Varthur, Kadugodi, Kalkere',
      water_source: 'Borewell (Kadugodi)',
      bis_certified: false,
      rates: { 6000: 1300, 12000: 2400 },
    },
  ] as const;

  const vendorIds: number[] = [];
  for (const v of vendors) {
    const { rates, ...row } = v;
    const [id] = await knex('vendors').insert(row);
    vendorIds.push(id);
    if (rates === 'BENCHMARK') {
      for (const [cap, base] of [[4000, 660], [5000, 700], [6000, 740], [12000, 1290]] as const) {
        await knex('vendor_rates').insert({ vendor_id: id, capacity_l: cap, base_price: base, per_km_beyond_2km: cap === 12000 ? 70 : 50 });
      }
    } else {
      for (const [cap, base] of Object.entries(rates)) {
        await knex('vendor_rates').insert({ vendor_id: id, capacity_l: Number(cap), base_price: base, per_km_beyond_2km: Number(cap) === 12000 ? 80 : 60 });
      }
    }
  }
  const [bwssb, lakshmi, reddy] = vendorIds;

  const users = [
    { name: 'Anitha Rao', email: 'manager@varthurgreens.in', role: 'MANAGER', society_id: greens, flat_no: 'Office' },
    { name: 'Payaswini N', email: 'resident@varthurgreens.in', role: 'RESIDENT', society_id: greens, flat_no: 'B-704' },
    { name: 'Rohit Menon', email: 'rohit@varthurgreens.in', role: 'RESIDENT', society_id: greens, flat_no: 'C-1102' },
    { name: 'Suresh Gowda', email: 'manager@kalkerelakeview.in', role: 'MANAGER', society_id: kalkere, flat_no: 'Office' },
    { name: 'BWSSB Dispatch Desk', email: 'dispatch@sancharicauvery.in', role: 'VENDOR', vendor_id: bwssb },
    { name: 'Lakshmi Narayan', email: 'owner@srilakshmiwater.in', role: 'VENDOR', vendor_id: lakshmi },
    { name: 'Ramesh Reddy', email: 'ops@reddyaqua.in', role: 'VENDOR', vendor_id: reddy },
  ];
  const userIds: Record<string, number> = {};
  for (const u of users) {
    const [id] = await knex('users').insert({ ...u, password_hash: hash, created_at: toDb(new Date(now.getTime() - 40 * DAY)) });
    userIds[u.email] = id;
  }
  const managerId = userIds['manager@varthurgreens.in'];
  const kalkereManager = userIds['manager@kalkerelakeview.in'];

  // --- 10 days of sump readings + deliveries for Varthur Greens -------------
  // ~600 residents × ~100 L/day ≈ 60 kL/day drawn from the sump; borewell yield
  // covers part of it, tankers cover the rest.
  const deliveredBookings: { at: Date; vendor: number; cap: number }[] = [];
  let level = 150000;
  const readings: { at: Date; level: number }[] = [];
  for (let d = 10; d >= 0; d--) {
    for (const hour of [6, 18]) {
      const at = new Date(now.getTime() - d * DAY);
      at.setUTCHours(hour - 5, 30, 0, 0); // 06:00 / 18:00 IST
      if (at > now) continue;
      const usage = Math.round(26000 + rand() * 8000);
      level -= usage;
      if (level < 60000) {
        // morning tanker convoy after the evening reading dips
        const vendor = rand() > 0.55 ? bwssb : rand() > 0.5 ? lakshmi : reddy;
        const loads = 4;
        for (let i = 0; i < loads; i++) deliveredBookings.push({ at: new Date(at.getTime() - 2 * HOUR + i * 20 * 60000), vendor, cap: 12000 });
        level += loads * 12000;
      }
      readings.push({ at, level: Math.max(0, level) });
    }
  }
  // leave the sump trending low so the dashboard shows a "book now" state
  const last = readings[readings.length - 1];
  last.level = 52000;
  for (const r of readings) {
    await knex('sump_readings').insert({ society_id: greens, level_l: r.level, recorded_at: toDb(r.at), recorded_by: managerId });
  }

  const vendorRate = async (vendorId: number, cap: number) =>
    knex('vendor_rates').where({ vendor_id: vendorId, capacity_l: cap }).first();

  let otpSeed = 314159;
  const nextOtp = () => {
    otpSeed = (otpSeed * 7919 + 13) % 1000000;
    return String(otpSeed).padStart(6, '0');
  };

  const insertBooking = async (b: {
    society: number;
    vendor: number;
    cap: number;
    distance: number;
    slot: Date;
    window: 'MORNING' | 'AFTERNOON' | 'EVENING';
    status: string;
    createdBy: number;
    deliveredAt?: Date;
    driver?: string;
    vehicle?: string;
  }) => {
    const rate = await vendorRate(b.vendor, b.cap);
    await knex('bookings').insert({
      society_id: b.society,
      vendor_id: b.vendor,
      capacity_l: b.cap,
      distance_km: b.distance,
      quoted_price: priceFor(Number(rate.base_price), Number(rate.per_km_beyond_2km), b.distance),
      benchmark_price: benchmarkPrice(b.cap, b.distance),
      slot_date: b.slot.toISOString().slice(0, 10),
      slot_window: b.window,
      status: b.status,
      delivery_otp: nextOtp(),
      driver_name: b.driver ?? null,
      vehicle_no: b.vehicle ?? null,
      created_by: b.createdBy,
      created_at: toDb(new Date(b.slot.getTime() - DAY)),
      delivered_at: b.deliveredAt ? toDb(b.deliveredAt) : null,
    });
  };

  const drivers = [['Manjunath K', 'KA-53-AB-4821'], ['Shivu B', 'KA-03-MN-7712'], ['Imran Pasha', 'KA-51-C-2290']];
  for (const [i, d] of deliveredBookings.entries()) {
    const [driver, vehicle] = drivers[i % drivers.length];
    await insertBooking({
      society: greens, vendor: d.vendor, cap: d.cap, distance: 4.5, slot: d.at, window: 'MORNING',
      status: 'DELIVERED', createdBy: managerId, deliveredAt: d.at, driver, vehicle,
    });
  }
  // upcoming + in-flight work so every role has something to act on
  const tomorrow = new Date(now.getTime() + DAY);
  await insertBooking({ society: greens, vendor: bwssb, cap: 12000, distance: 4.5, slot: now, window: 'EVENING', status: 'DISPATCHED', createdBy: managerId, driver: 'Manjunath K', vehicle: 'KA-53-AB-4821' });
  await insertBooking({ society: greens, vendor: bwssb, cap: 12000, distance: 4.5, slot: tomorrow, window: 'MORNING', status: 'ACCEPTED', createdBy: managerId, driver: 'Shivu B', vehicle: 'KA-03-MN-7712' });
  await insertBooking({ society: greens, vendor: lakshmi, cap: 12000, distance: 4.5, slot: tomorrow, window: 'AFTERNOON', status: 'REQUESTED', createdBy: managerId });
  await insertBooking({ society: kalkere, vendor: reddy, cap: 6000, distance: 2, slot: tomorrow, window: 'MORNING', status: 'REQUESTED', createdBy: kalkereManager });
  await insertBooking({ society: kalkere, vendor: bwssb, cap: 12000, distance: 2, slot: new Date(now.getTime() - 3 * DAY), window: 'MORNING', status: 'DELIVERED', createdBy: kalkereManager, deliveredAt: new Date(now.getTime() - 3 * DAY), driver: 'Imran Pasha', vehicle: 'KA-51-C-2290' });

  // Kalkere readings (lighter history)
  for (let d = 4; d >= 0; d--) {
    await knex('sump_readings').insert({
      society_id: kalkere,
      level_l: 60000 - (4 - d) * 9000,
      recorded_at: toDb(new Date(now.getTime() - d * DAY - 2 * HOUR)),
      recorded_by: kalkereManager,
    });
  }

  const complaints = [
    { user: 'resident@varthurgreens.in', category: 'LOW_PRESSURE', description: 'Very low pressure on 7th floor of B block between 7 and 9 am for the last three days.', status: 'IN_PROGRESS', note: 'Booster pump serviced, monitoring.' },
    { user: 'rohit@varthurgreens.in', category: 'DIRTY_WATER', description: 'Water in C block kitchen taps looked muddy after yesterday evening tanker.', status: 'OPEN' },
    { user: 'resident@varthurgreens.in', category: 'NO_WATER', description: 'No water at all in B-704 on Sunday morning till 11 am.', status: 'RESOLVED', note: 'Overhead tank valve was closed during cleaning.' },
  ];
  for (const [i, c] of complaints.entries()) {
    const created = new Date(now.getTime() - (i + 1) * DAY);
    await knex('complaints').insert({
      society_id: greens,
      user_id: userIds[c.user],
      category: c.category,
      description: c.description,
      status: c.status,
      manager_note: c.note ?? null,
      created_at: toDb(created),
      resolved_at: c.status === 'RESOLVED' ? toDb(new Date(created.getTime() + 5 * HOUR)) : null,
    });
  }
}
