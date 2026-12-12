import { describe, expect, it } from 'vitest';
import { computeHouseholdForecast } from './forecast.engine.js';

describe('Independent Household Forecast Engine (DEC-014)', () => {
  it('returns INSUFFICIENT and projectedTotalLiters=null when < 2 intervals or < 3 measured span days', () => {
    const tooFewIntervals = computeHouseholdForecast({
      alreadyMeasuredPeriodLiters: 420,
      measuredDailyAverageLiters: 420,
      remainingDaysInPeriod: 20,
      measuredIntervals: 1,
      measuredSpanDays: 4,
    });
    expect(tooFewIntervals.forecastSufficiencyStatus).toBe('INSUFFICIENT');
    expect(tooFewIntervals.projectedTotalLiters).toBeNull();
    expect(tooFewIntervals.label).toBe('Perkiraan Belum Tersedia');

    const tooFewDays = computeHouseholdForecast({
      alreadyMeasuredPeriodLiters: 800,
      measuredDailyAverageLiters: 400,
      remainingDaysInPeriod: 20,
      measuredIntervals: 2,
      measuredSpanDays: 2.5,
    });
    expect(tooFewDays.forecastSufficiencyStatus).toBe('INSUFFICIENT');
    expect(tooFewDays.projectedTotalLiters).toBeNull();
  });

  it('returns LOW_CONFIDENCE with transparent estimate when >=2 intervals & >=3 days but <7 days or <3 intervals', () => {
    const lowConf = computeHouseholdForecast({
      alreadyMeasuredPeriodLiters: 1640,
      measuredDailyAverageLiters: 410,
      remainingDaysInPeriod: 26,
      measuredIntervals: 2,
      measuredSpanDays: 4,
    });

    expect(lowConf.forecastSufficiencyStatus).toBe('LOW_CONFIDENCE');
    expect(lowConf.isEstimated).toBe(true);
    expect(lowConf.label).toBe('Perkiraan Awal');
    // 1640 + 410 * 26 = 12300.000
    expect(lowConf.projectedTotalLiters).toBe('12300.000');
    expect(lowConf.coverageNote).toContain('4');
  });

  it('returns USABLE independently of the 7-interval anomaly rule when >=3 intervals & >=7 span days exist', () => {
    const usable = computeHouseholdForecast({
      alreadyMeasuredPeriodLiters: 2870,
      measuredDailyAverageLiters: 410,
      remainingDaysInPeriod: 23,
      measuredIntervals: 4, // Note: < 7 intervals for anomaly, yet USABLE for forecast!
      measuredSpanDays: 7,
    });

    expect(usable.forecastSufficiencyStatus).toBe('USABLE');
    expect(usable.isEstimated).toBe(true);
    expect(usable.label).toBe('Perkiraan Bulan Ini');
    // 2870 + 410 * 23 = 12300.000
    expect(usable.projectedTotalLiters).toBe('12300.000');
    // K-2: Indonesian human-readable formatting (no English `.000` dot decimals or "interval" jargon)
    expect(usable.coverageNote).toContain('410 L/hari');
    expect(usable.coverageNote).not.toContain('410.000');
    expect(usable.coverageNote).not.toMatch(/\binterval\b/i);
  });
});
