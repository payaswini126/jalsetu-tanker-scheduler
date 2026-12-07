import { describe, expect, it } from 'vitest';
import { averageDailyConsumption, buildForecast, suggestTankers } from '../src/services/forecast.js';

const now = new Date('2026-12-07T12:00:00Z');
const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3600000).toISOString();

describe('sump forecasting', () => {
  it('computes daily consumption accounting for tanker deliveries', () => {
    const readings = [
      { levelL: 100000, recordedAt: at(48) },
      { levelL: 70000, recordedAt: at(24) }, // used 30k
      { levelL: 64000, recordedAt: at(0) }, // used 30k with a 24k delivery in between
    ];
    const deliveries = [{ capacityL: 24000, deliveredAt: at(12) }];
    expect(averageDailyConsumption(readings, deliveries, 7, now)).toBe(30000);
  });

  it('returns 0 with fewer than two readings', () => {
    expect(averageDailyConsumption([{ levelL: 1, recordedAt: at(1) }], [], 7, now)).toBe(0);
  });

  it('splits a deficit into standard tanker loads', () => {
    expect(suggestTankers(30000)).toEqual([
      { capacityL: 12000, count: 2 },
      { capacityL: 6000, count: 1 },
    ]);
    expect(suggestTankers(0)).toEqual([]);
  });

  it('escalates urgency as days of water left fall', () => {
    const base = { capacityL: 100000, avgDailyConsumptionL: 20000, incomingL: 0 };
    expect(buildForecast({ ...base, currentLevelL: 15000 }).urgency).toBe('CRITICAL');
    expect(buildForecast({ ...base, currentLevelL: 30000 }).urgency).toBe('BOOK_NOW');
    expect(buildForecast({ ...base, currentLevelL: 60000 }).urgency).toBe('PLAN_AHEAD');
    const ok = buildForecast({ ...base, currentLevelL: 90000 });
    expect(ok.urgency).toBe('OK');
    expect(ok.suggestedTankers).toEqual([]);
  });

  it('counts tankers already on the way', () => {
    const f = buildForecast({ capacityL: 100000, avgDailyConsumptionL: 20000, currentLevelL: 30000, incomingL: 24000 });
    expect(f.daysOfWaterLeft).toBe(2.7);
    expect(f.urgency).toBe('PLAN_AHEAD');
  });
});
