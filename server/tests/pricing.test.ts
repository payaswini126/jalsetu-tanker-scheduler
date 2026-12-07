import { describe, expect, it } from 'vitest';
import { benchmarkPrice, checkPrice, extraKm } from '../src/services/pricing.js';

describe('BWSSB Sanchari Cauvery benchmark', () => {
  it('uses the flat tariff inside the 2 km radius', () => {
    expect(benchmarkPrice(4000, 1.5)).toBe(660);
    expect(benchmarkPrice(6000, 2)).toBe(740);
    expect(benchmarkPrice(12000, 0)).toBe(1290);
  });

  it('adds ₹50/km for small tankers and ₹70/km for 12 kL beyond 2 km (rounded up)', () => {
    expect(extraKm(4.5)).toBe(3);
    expect(benchmarkPrice(6000, 4.5)).toBe(740 + 3 * 50);
    expect(benchmarkPrice(12000, 4.5)).toBe(1290 + 3 * 70);
  });

  it('rejects unknown tanker sizes', () => {
    expect(() => benchmarkPrice(9000, 1)).toThrow();
  });

  it('flags fair, high and gouging quotes', () => {
    expect(checkPrice(1290, 12000, 1).flag).toBe('FAIR');
    expect(checkPrice(1700, 12000, 1).flag).toBe('HIGH');
    const gouging = checkPrice(2500, 12000, 1);
    expect(gouging.flag).toBe('GOUGING');
    expect(gouging.overchargePct).toBeCloseTo(93.8, 1);
    expect(gouging.pricePerKl).toBeCloseTo(208.3, 1);
  });
});
