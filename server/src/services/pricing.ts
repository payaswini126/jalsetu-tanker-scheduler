/**
 * BWSSB "Sanchari Cauvery" published tanker tariff (launched 9 May 2025):
 * within 2 km: 4,000 L ₹660 · 5,000 L ₹700 · 6,000 L ₹740 · 12,000 L ₹1,290;
 * beyond 2 km: +₹50/km for smaller tankers, +₹70/km for 12,000 L tankers.
 * Source: Moneycontrol / The Hindu, 9 May 2025 (see README).
 */
export const SANCHARI_CAUVERY_TARIFF: Record<number, { base: number; perKm: number }> = {
  4000: { base: 660, perKm: 50 },
  5000: { base: 700, perKm: 50 },
  6000: { base: 740, perKm: 50 },
  12000: { base: 1290, perKm: 70 },
};

export const TANKER_CAPACITIES = Object.keys(SANCHARI_CAUVERY_TARIFF).map(Number);

export const FREE_RADIUS_KM = 2;

export function extraKm(distanceKm: number): number {
  return Math.max(0, Math.ceil(distanceKm - FREE_RADIUS_KM));
}

export function priceFor(base: number, perKm: number, distanceKm: number): number {
  return base + extraKm(distanceKm) * perKm;
}

export function benchmarkPrice(capacityL: number, distanceKm: number): number {
  const tariff = SANCHARI_CAUVERY_TARIFF[capacityL];
  if (!tariff) throw new Error(`No benchmark tariff for ${capacityL} L tanker`);
  return priceFor(tariff.base, tariff.perKm, distanceKm);
}

export type FairnessFlag = 'FAIR' | 'HIGH' | 'GOUGING';

export interface PriceCheck {
  quotedPrice: number;
  benchmarkPrice: number;
  overchargePct: number;
  pricePerKl: number;
  flag: FairnessFlag;
}

/** Compares a quote with the government benchmark. >25% above = HIGH, >60% above = GOUGING. */
export function checkPrice(quotedPrice: number, capacityL: number, distanceKm: number): PriceCheck {
  const benchmark = benchmarkPrice(capacityL, distanceKm);
  const overchargePct = Math.round(((quotedPrice - benchmark) / benchmark) * 1000) / 10;
  const flag: FairnessFlag = overchargePct > 60 ? 'GOUGING' : overchargePct > 25 ? 'HIGH' : 'FAIR';
  return {
    quotedPrice,
    benchmarkPrice: benchmark,
    overchargePct,
    pricePerKl: Math.round((quotedPrice / (capacityL / 1000)) * 10) / 10,
    flag,
  };
}
