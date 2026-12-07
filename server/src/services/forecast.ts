import { TANKER_CAPACITIES } from './pricing.js';

export interface Reading {
  levelL: number;
  recordedAt: string; // ISO
}

export interface Delivery {
  capacityL: number;
  deliveredAt: string; // ISO
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Average daily consumption from sump readings. Between two readings,
 * consumption = previous level + water delivered in between - current level.
 * Only the trailing `windowDays` are used.
 */
export function averageDailyConsumption(readings: Reading[], deliveries: Delivery[], windowDays = 7, now = new Date()): number {
  const since = now.getTime() - windowDays * DAY_MS;
  const rs = readings
    .filter((r) => new Date(r.recordedAt).getTime() >= since)
    .sort((a, b) => +new Date(a.recordedAt) - +new Date(b.recordedAt));
  if (rs.length < 2) return 0;
  let consumed = 0;
  for (let i = 1; i < rs.length; i++) {
    const from = +new Date(rs[i - 1].recordedAt);
    const to = +new Date(rs[i].recordedAt);
    const delivered = deliveries
      .filter((d) => {
        const t = +new Date(d.deliveredAt);
        return t > from && t <= to;
      })
      .reduce((sum, d) => sum + d.capacityL, 0);
    consumed += Math.max(0, rs[i - 1].levelL + delivered - rs[i].levelL);
  }
  const spanDays = (+new Date(rs[rs.length - 1].recordedAt) - +new Date(rs[0].recordedAt)) / DAY_MS;
  return spanDays > 0 ? Math.round(consumed / spanDays) : 0;
}

/** Greedy split of a deficit into standard tanker loads, largest first. */
export function suggestTankers(deficitL: number): { capacityL: number; count: number }[] {
  if (deficitL <= 0) return [];
  const sizes = [...TANKER_CAPACITIES].sort((a, b) => b - a);
  const smallest = sizes[sizes.length - 1];
  let remaining = deficitL;
  const plan: { capacityL: number; count: number }[] = [];
  for (const size of sizes) {
    const count = Math.floor(remaining / size);
    if (count > 0) {
      plan.push({ capacityL: size, count });
      remaining -= count * size;
    }
  }
  if (remaining >= smallest / 2) {
    const existing = plan.find((p) => p.capacityL === smallest);
    if (existing) existing.count += 1;
    else plan.push({ capacityL: smallest, count: 1 });
  }
  return plan;
}

export type Urgency = 'CRITICAL' | 'BOOK_NOW' | 'PLAN_AHEAD' | 'OK';

export interface Forecast {
  currentLevelL: number;
  capacityL: number;
  fillPct: number;
  avgDailyConsumptionL: number;
  daysOfWaterLeft: number | null;
  urgency: Urgency;
  incomingL: number;
  recommendation: string;
  suggestedTankers: { capacityL: number; count: number }[];
}

/**
 * Turns sump data into an actionable recommendation. BWSSB promises delivery
 * within 24h, private suppliers vary, so we ask managers to book once fewer
 * than 2 days of water remain (counting tankers already on the way).
 */
export function buildForecast(input: {
  currentLevelL: number;
  capacityL: number;
  avgDailyConsumptionL: number;
  incomingL: number;
  targetFillPct?: number;
}): Forecast {
  const { currentLevelL, capacityL, avgDailyConsumptionL, incomingL } = input;
  const targetFill = input.targetFillPct ?? 0.9;
  const effective = currentLevelL + incomingL;
  const daysLeft = avgDailyConsumptionL > 0 ? Math.round((effective / avgDailyConsumptionL) * 10) / 10 : null;
  let urgency: Urgency = 'OK';
  if (daysLeft !== null) {
    if (daysLeft < 1) urgency = 'CRITICAL';
    else if (daysLeft < 2) urgency = 'BOOK_NOW';
    else if (daysLeft < 3.5) urgency = 'PLAN_AHEAD';
  }
  const deficit = Math.max(0, Math.round(capacityL * targetFill - effective));
  const suggestedTankers = urgency === 'OK' ? [] : suggestTankers(deficit);
  const messages: Record<Urgency, string> = {
    CRITICAL: 'Less than a day of water left. Book the nearest available tanker immediately and consider rationing common-area use.',
    BOOK_NOW: 'Under 2 days of water left. Book now so delivery lands inside the 24-hour window.',
    PLAN_AHEAD: 'About 2–3 days of water left. Schedule a tanker for tomorrow to avoid peak-hour pricing.',
    OK: 'Sump level is healthy. No booking needed today.',
  };
  return {
    currentLevelL,
    capacityL,
    fillPct: Math.round((currentLevelL / capacityL) * 1000) / 10,
    avgDailyConsumptionL,
    daysOfWaterLeft: daysLeft,
    urgency,
    incomingL,
    recommendation: messages[urgency],
    suggestedTankers,
  };
}
