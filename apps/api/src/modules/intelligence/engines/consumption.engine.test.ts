import { describe, expect, it } from 'vitest';
import {
  buildHouseholdAnalytics,
  computeMeterIntervals,
  type GoalInput,
  type MeterInput,
  type ReadingInput,
} from './consumption.engine.js';

function makeReading(
  id: string,
  waterMeterId: string,
  recordedAtIso: string,
  canonicalLiters: string,
  qualityStatus: ReadingInput['qualityStatus'] = 'VALID',
): ReadingInput {
  return {
    id,
    waterMeterId,
    recordedAt: new Date(recordedAtIso),
    rawValue: canonicalLiters,
    rawUnit: 'LITER',
    canonicalLiters,
    qualityStatus,
  };
}

describe('Consumption & Daily Analytics Engine (DEC-009, DEC-014, DEC-016)', () => {
  const mainMeter: MeterInput = {
    id: 'm-main',
    name: 'Meteran Utama PDAM',
    sourceUnit: 'CUBIC_METER',
    contributesToHouseholdTotal: true,
    isActive: true,
  };

  const gardenSubMeter: MeterInput = {
    id: 'm-sub',
    name: 'Meteran Taman (Tambahan)',
    sourceUnit: 'LITER',
    contributesToHouseholdTotal: false,
    isActive: true,
  };

  it('computes decimal-safe intervals and breaks cleanly at METER_REPLACED without negative deltas', () => {
    const readings: ReadingInput[] = [
      makeReading('r1', 'm-main', '2026-11-20T07:00:00+07:00', '10000.000'),
      makeReading('r2', 'm-main', '2026-11-21T07:00:00+07:00', '10400.125'),
      makeReading('r3', 'm-main', '2026-11-22T07:00:00+07:00', '10820.375'),
      // Meter replaced -> starts fresh at 50.000 L
      makeReading('r4', 'm-main', '2026-11-23T07:00:00+07:00', '50.000', 'METER_REPLACED'),
      makeReading('r5', 'm-main', '2026-11-24T07:00:00+07:00', '460.000'),
    ];

    const result = computeMeterIntervals(readings);
    expect(result.hasPendingReset).toBe(false);
    expect(result.resetBoundaryCount).toBe(1);
    // Only 3 valid intervals: (r1->r2), (r2->r3), (r4->r5); (r3->r4) is a reset break!
    expect(result.allValidIntervals).toHaveLength(3);
    expect(result.allValidIntervals[0]?.deltaLiters).toBe('400.125');
    expect(result.allValidIntervals[1]?.deltaLiters).toBe('420.250');
    expect(result.allValidIntervals[2]?.deltaLiters).toBe('410.000');
    expect(result.allValidIntervals.every((i) => Number(i.deltaLiters) >= 0)).toBe(true);
    // Post-reset baseline stream contains only intervals AFTER the latest reset (r4->r5)
    expect(result.postResetIntervals).toHaveLength(1);
    expect(result.postResetIntervals[0]?.endReadingId).toBe('r5');
  });

  it('flags hasPendingReset when latest reading is SUSPECT_RESET', () => {
    const readings: ReadingInput[] = [
      makeReading('r1', 'm-main', '2026-11-20T07:00:00+07:00', '10000.000'),
      makeReading('r2', 'm-main', '2026-11-21T07:00:00+07:00', '10400.000'),
      makeReading('r3', 'm-main', '2026-11-22T07:00:00+07:00', '100.000', 'SUSPECT_RESET'),
    ];
    const result = computeMeterIntervals(readings);
    expect(result.hasPendingReset).toBe(true);
    expect(result.allValidIntervals).toHaveLength(1);
  });

  it('excludes sub-meters (contributesToHouseholdTotal=false) from household totals & targets while preserving per-meter breakdown', () => {
    const readings: ReadingInput[] = [
      makeReading('r1', 'm-main', '2026-12-01T00:00:00+07:00', '10000.000'),
      makeReading('r2', 'm-main', '2026-12-02T00:00:00+07:00', '10400.000'),
      makeReading('r3', 'm-main', '2026-12-03T00:00:00+07:00', '10850.000'),
      // Sub-meter consumed 500 L over the same 2 days — MUST NOT double-count into household total!
      makeReading('s1', 'm-sub', '2026-12-01T00:00:00+07:00', '1000.000'),
      makeReading('s2', 'm-sub', '2026-12-03T00:00:00+07:00', '1500.000'),
    ];
    const goals: GoalInput[] = [{ effectiveFrom: '2026-12-01', targetLitersPerDay: '450.000' }];

    const analytics = buildHouseholdAnalytics({
      timezone: 'Asia/Jakarta',
      fromDate: '2026-12-01',
      toDate: '2026-12-02',
      meters: [mainMeter, gardenSubMeter],
      readings,
      goals,
    });

    expect(analytics.contributingMetersCount).toBe(1);
    expect(analytics.excludedSubMetersCount).toBe(1);
    // Main meter only: 400 + 450 = 850 L (NOT 1350 L)
    expect(analytics.totalLiters).toBe('850.000');
    expect(analytics.dailyAverageLiters).toBe('425.000');
    expect(analytics.dataMeasurementKind).toBe('MEASURED');
    expect(analytics.dataMeasurementLabel).toBe('Catatan Langsung');
    expect(analytics.periodTargetLiters).toBe('900.000');
    expect(analytics.targetStatus).toBe('ON_TARGET');

    // Per-meter breakdown still shows BOTH meters clearly tagged
    expect(analytics.perMeterBreakdown).toHaveLength(2);
    const subRow = analytics.perMeterBreakdown.find((m) => m.waterMeterId === 'm-sub');
    expect(subRow?.contributesToHouseholdTotal).toBe(false);
    expect(subRow?.meterRoleLabel).toBe('Meteran Tambahan');
    expect(subRow?.totalLiters).toBe('500.000');
  });

  it('labels multi-day sparse readings as ESTIMATED (Perkiraan Harian) without fabricating measured spikes', () => {
    const readings: ReadingInput[] = [
      // Direct 1-day interval on Dec 1: 400 L (Catatan Langsung)
      makeReading('r1', 'm-main', '2026-12-01T00:00:00+07:00', '10000.000'),
      makeReading('r2', 'm-main', '2026-12-02T00:00:00+07:00', '10400.000'),
      // Sparse 3-day interval spanning Dec 2, Dec 3, Dec 4: 1,290 L -> 430 L/day (Perkiraan Harian)
      makeReading('r3', 'm-main', '2026-12-05T00:00:00+07:00', '11690.000'),
    ];

    const analytics = buildHouseholdAnalytics({
      timezone: 'Asia/Jakarta',
      fromDate: '2026-12-01',
      toDate: '2026-12-04',
      meters: [mainMeter],
      readings,
      goals: [],
    });

    expect(analytics.totalLiters).toBe('1690.000');
    expect(analytics.dataMeasurementKind).toBe('MIXED');
    expect(analytics.series).toHaveLength(4);
    expect(analytics.series[0]).toMatchObject({
      date: '2026-12-01',
      liters: '400.000',
      measurementKind: 'MEASURED',
      measurementLabel: 'Catatan Langsung',
    });
    for (const idx of [1, 2, 3]) {
      expect(analytics.series[idx]).toMatchObject({
        liters: '430.000',
        measurementKind: 'ESTIMATED',
        measurementLabel: 'Perkiraan Harian',
      });
    }
  });

  it('computes effective-dated day-by-day household target sum cleanly across mid-period changes (DEC-014)', () => {
    const readings: ReadingInput[] = [
      makeReading('r1', 'm-main', '2026-12-01T00:00:00+07:00', '10000.000'),
      makeReading('r2', 'm-main', '2026-12-05T00:00:00+07:00', '11800.000'),
    ];
    const goals: GoalInput[] = [
      { effectiveFrom: '2026-12-01', targetLitersPerDay: '400.000' }, // Dec 1 & Dec 2 -> 800 L
      { effectiveFrom: '2026-12-03', targetLitersPerDay: '500.000' }, // Dec 3 & Dec 4 -> 1000 L
    ];

    const analytics = buildHouseholdAnalytics({
      timezone: 'Asia/Jakarta',
      fromDate: '2026-12-01',
      toDate: '2026-12-04',
      meters: [mainMeter],
      readings,
      goals,
    });

    // Total target = 400 + 400 + 500 + 500 = 1800.000 L; actual = 1800.000 L -> ON_TARGET
    expect(analytics.periodTargetLiters).toBe('1800.000');
    expect(analytics.activeTargetLitersPerDay).toBe('500.000');
    expect(analytics.series[0]?.targetLiters).toBe('400.000');
    expect(analytics.series[1]?.targetLiters).toBe('400.000');
    expect(analytics.series[2]?.targetLiters).toBe('500.000');
    expect(analytics.series[3]?.targetLiters).toBe('500.000');
    expect(analytics.targetStatus).toBe('ON_TARGET');
  });

  it('computes exact union measuredDays across two simultaneous contributing meters spanning 07:00->07:00', () => {
    const secondMain: MeterInput = {
      id: 'm-well',
      name: 'Meteran Sumur Bor',
      sourceUnit: 'LITER',
      contributesToHouseholdTotal: true,
      isActive: true,
    };
    const readings: ReadingInput[] = [
      makeReading('a1', 'm-main', '2026-12-01T07:00:00+07:00', '10000.000'),
      makeReading('a2', 'm-main', '2026-12-02T07:00:00+07:00', '10400.000'),
      makeReading('b1', 'm-well', '2026-12-01T07:00:00+07:00', '5000.000'),
      makeReading('b2', 'm-well', '2026-12-02T07:00:00+07:00', '5200.000'),
    ];

    const analytics = buildHouseholdAnalytics({
      timezone: 'Asia/Jakarta',
      fromDate: '2026-12-01',
      toDate: '2026-12-02',
      meters: [mainMeter, secondMain],
      readings,
      goals: [],
    });

    // Both meters ran over the exact same 24h span -> union measuredDays = 1.00, dailyAvg = 600.000 L/hari
    expect(analytics.contributingMetersCount).toBe(2);
    expect(analytics.totalLiters).toBe('600.000');
    expect(analytics.measuredDaysInPeriod).toBe(1);
    expect(analytics.dailyAverageLiters).toBe('600.000');
  });

  it('reports OVER_TARGET honestly on a partially populated 14-day window when daily average exceeds target (K-2)', () => {
    const readings: ReadingInput[] = [
      makeReading('p1', 'm-main', '2026-11-26T07:00:00+07:00', '140460.000'),
      makeReading('p2', 'm-main', '2026-11-27T07:00:00+07:00', '140860.000'),
      makeReading('p3', 'm-main', '2026-11-28T07:00:00+07:00', '141280.000'),
      makeReading('p4', 'm-main', '2026-11-29T07:00:00+07:00', '141700.000'),
      makeReading('p5', 'm-main', '2026-11-30T07:00:00+07:00', '142440.000'), // +740 L spike
    ];
    const goals: GoalInput[] = [{ effectiveFrom: '2026-11-01', targetLitersPerDay: '450.000' }];

    const analytics = buildHouseholdAnalytics({
      timezone: 'Asia/Jakarta',
      fromDate: '2026-11-26',
      toDate: '2026-12-09', // 14-day window where only 4.00 days are measured (avg = 495 L/day > 450 L/day)
      meters: [mainMeter],
      readings,
      goals,
    });

    expect(analytics.periodDays).toBe(14);
    expect(analytics.periodTargetLiters).toBe('6300.000');
    expect(Number(analytics.dailyAverageLiters)).toBeGreaterThan(450);
    expect(analytics.targetStatus).toBe('OVER_TARGET');
    expect(Number(analytics.targetVarianceLiters)).toBeGreaterThan(0);
  });
});
