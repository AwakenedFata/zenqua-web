import { describe, expect, it } from 'vitest';
import { type MeterAnomalyEvaluation } from './anomaly.engine.js';
import { type HouseholdAnalyticsResult } from './consumption.engine.js';
import { buildRuleBasedRecommendations } from './recommendations.engine.js';

function makeBaseAnalytics(
  overrides: Partial<HouseholdAnalyticsResult> = {},
): HouseholdAnalyticsResult {
  return {
    timezone: 'Asia/Jakarta',
    fromDate: '2026-12-01',
    toDate: '2026-12-14',
    periodDays: 14,
    contributingMetersCount: 1,
    excludedSubMetersCount: 0,
    totalLiters: '7000.000',
    dailyAverageLiters: '500.000',
    measuredDaysInPeriod: 14,
    measuredIntervalsInPeriod: 14,
    dataMeasurementKind: 'MEASURED',
    dataMeasurementLabel: 'Catatan Langsung',
    activeTargetLitersPerDay: '450.000',
    periodTargetLiters: '6300.000',
    targetVarianceLiters: '700.000',
    targetStatus: 'OVER_TARGET',
    priorPeriodComparison: {
      status: 'INSUFFICIENT_PRIOR_DATA',
      previousFromDate: '2026-11-17',
      previousToDate: '2026-11-30',
      previousTotalLiters: null,
      deltaLiters: null,
      deltaPercent: null,
    },
    series: [],
    perMeterBreakdown: [],
    lastReadingAt: '2026-12-14T07:00:00+07:00',
    ...overrides,
  };
}

describe('Deterministic Rule-Based Recommendations Engine (Phase 6A — Zero Groq)', () => {
  it('prioritizes OPEN anomaly and over-target facts without fabricated savings % or pipe-leak diagnosis', () => {
    const baselines: MeterAnomalyEvaluation[] = [
      {
        waterMeterId: 'm1',
        meterName: 'Meteran Utama PDAM',
        contributesToHouseholdTotal: true,
        meterRoleLabel: 'Meteran Utama',
        anomalyBaselineStatus: 'READY',
        validIntervalsCount: 9,
        requiredIntervals: 7,
        label: 'Pemantauan Aktif',
        baselineMedianLitersPerDay: 410,
        latestIntervalRateLitersPerDay: 740,
        relativeMultiplier: 1.5,
        minAbsoluteDeltaLpd: 100,
        triggeredAnomaly: null,
      },
    ];

    const recs = buildRuleBasedRecommendations({
      analytics: makeBaseAnalytics(),
      meterBaselines: baselines,
      openAlerts: [
        {
          id: 'alert-1',
          meterName: 'Meteran Utama PDAM',
          actualRateLitersPerDay: 740,
          baselineMedianLitersPerDay: 410,
          severity: 'MEDIUM',
        },
      ],
    });

    expect(recs.length).toBeGreaterThanOrEqual(3);
    expect(recs.length).toBeLessThanOrEqual(5);
    expect(recs[0]?.ruleKey).toBe('OPEN_ANOMALY_INSPECTION');
    expect(recs[0]?.summary).toContain('bukan pasti pipa bocor');
    expect(recs[1]?.ruleKey).toBe('ABOVE_DAILY_TARGET');
    // K-2: Indonesian human-readable formatting in summary (never English fixed-3 `500.000` / `450.000`)
    expect(recs[1]?.summary).toContain('500 L/hari');
    expect(recs[1]?.summary).toContain('450 L/hari');
    expect(recs[1]?.summary).not.toContain('500.000');
    expect(recs[1]?.summary).not.toContain('450.000');

    // Guard against fabricated percentages, Rupiah costs, or vendor names
    for (const r of recs) {
      const text = `${r.title} ${r.summary} ${r.actionSteps.join(' ')}`;
      expect(text).not.toMatch(/%|Rp\s?\d|Groq|kWh|CO2/i);
      expect(r.evidenceSnapshot.sourceTag).toBe('Saran praktis (tanpa AI)');
    }
  });

  it('produces explicitly labeled general starter guidance when household has 0 readings', () => {
    const recs = buildRuleBasedRecommendations({
      analytics: makeBaseAnalytics({
        totalLiters: '0.000',
        dailyAverageLiters: null,
        measuredDaysInPeriod: 0,
        measuredIntervalsInPeriod: 0,
        dataMeasurementKind: 'NONE',
        dataMeasurementLabel: null,
        activeTargetLitersPerDay: null,
        periodTargetLiters: null,
        targetVarianceLiters: null,
        targetStatus: 'NO_TARGET',
      }),
      meterBaselines: [],
      openAlerts: [],
    });

    expect(recs.length).toBeGreaterThanOrEqual(3);
    expect(recs.some((r) => r.ruleKey === 'SET_HOUSEHOLD_TARGET')).toBe(true);
    expect(recs.some((r) => r.evidenceSnapshot.basisType === 'GENERAL_GUIDE')).toBe(true);
  });
});
