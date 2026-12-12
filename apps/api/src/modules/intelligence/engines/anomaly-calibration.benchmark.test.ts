import { describe, expect, it } from 'vitest';
import {
  ANOMALY_UI_HEADING,
  ANOMALY_UI_STATUS_LABEL,
  DEFAULT_ANOMALY_CONFIG,
  evaluateMeterAnomaly,
} from './anomaly.engine.js';
import { type MeterInput, type ReadingInput } from './consumption.engine.js';

interface BenchmarkScenario {
  id: string;
  category:
    | 'low_flow_noise'
    | 'medium_flow_noise'
    | 'high_flow_noise'
    | 'low_flow_spike'
    | 'medium_flow_spike'
    | 'high_flow_spike'
    | 'cold_start_or_reset';
  description: string;
  expectedTrigger: boolean;
  contributesToHouseholdTotal?: boolean;
  /** Daily (or custom-day) interval deltas in liters */
  intervals: Array<{ days: number; liters: number; quality?: ReadingInput['qualityStatus'] }>;
}

function buildScenarioReadings(
  meterId: string,
  intervals: BenchmarkScenario['intervals'],
): ReadingInput[] {
  const startMs = Date.parse('2026-11-01T07:00:00+07:00');
  let cursorMs = startMs;
  let cumulativeLiters = 10_000;
  const readings: ReadingInput[] = [
    {
      id: `${meterId}-r0`,
      waterMeterId: meterId,
      recordedAt: new Date(cursorMs),
      rawValue: cumulativeLiters.toFixed(3),
      rawUnit: 'LITER',
      canonicalLiters: cumulativeLiters.toFixed(3),
      qualityStatus: 'VALID',
    },
  ];

  intervals.forEach((step, idx) => {
    cursorMs += Math.round(step.days * 86_400_000);
    if (step.quality === 'METER_REPLACED') {
      cumulativeLiters = 50;
    } else if (step.quality === 'SUSPECT_RESET') {
      cumulativeLiters = 10;
    } else {
      cumulativeLiters += step.liters;
    }
    readings.push({
      id: `${meterId}-r${idx + 1}`,
      waterMeterId: meterId,
      recordedAt: new Date(cursorMs),
      rawValue: cumulativeLiters.toFixed(3),
      rawUnit: 'LITER',
      canonicalLiters: cumulativeLiters.toFixed(3),
      qualityStatus: step.quality ?? 'VALID',
    });
  });

  return readings;
}

function regularHistory(rates: number[]): BenchmarkScenario['intervals'] {
  return rates.map((liters) => ({ days: 1, liters }));
}

const BENCHMARK_FIXTURES: BenchmarkScenario[] = [
  // A. Low-flow & sub-meter normal noise/jitter (6 negatives — MUST NOT trigger)
  {
    id: 'NF-01',
    category: 'low_flow_noise',
    description: 'Garden sub-meter 40 L/d -> 75 L/d (+35 L/d, 1.88x)',
    expectedTrigger: false,
    contributesToHouseholdTotal: false,
    intervals: regularHistory([38, 42, 40, 39, 41, 40, 42, 75]),
  },
  {
    id: 'NF-02',
    category: 'low_flow_noise',
    description: '1-person studio 80 L/d -> laundry day 135 L/d (+55 L/d, 1.69x)',
    expectedTrigger: false,
    intervals: regularHistory([78, 82, 80, 79, 81, 80, 82, 135]),
  },
  {
    id: 'NF-03',
    category: 'low_flow_noise',
    description: 'Balcony sub-meter 25 L/d -> wash balcony 70 L/d (+45 L/d, 2.80x)',
    expectedTrigger: false,
    contributesToHouseholdTotal: false,
    intervals: regularHistory([24, 26, 25, 25, 23, 27, 25, 70]),
  },
  {
    id: 'NF-04',
    category: 'low_flow_noise',
    description: '2-person home 140 L/d -> weekend guests 215 L/d (+75 L/d, 1.54x)',
    expectedTrigger: false,
    intervals: regularHistory([135, 145, 140, 138, 142, 140, 141, 215]),
  },
  {
    id: 'NF-05',
    category: 'low_flow_noise',
    description: 'Tiny patio sub-meter 15 L/d -> rinse floor 60 L/d (+45 L/d, 4.00x)',
    expectedTrigger: false,
    contributesToHouseholdTotal: false,
    intervals: regularHistory([14, 16, 15, 15, 16, 14, 15, 60]),
  },
  {
    id: 'NF-06',
    category: 'low_flow_noise',
    description: 'Quiet home 110 L/d -> wash motorbike 190 L/d (+80 L/d, 1.73x)',
    expectedTrigger: false,
    intervals: regularHistory([105, 112, 110, 108, 115, 110, 109, 190]),
  },

  // B. Medium-flow household normal variance (4 negatives — MUST NOT trigger)
  {
    id: 'NF-07',
    category: 'medium_flow_noise',
    description: '4-person PDAM 410 L/d -> heavy laundry 530 L/d (+120 L/d, 1.29x)',
    expectedTrigger: false,
    intervals: regularHistory([400, 420, 410, 405, 415, 410, 412, 530]),
  },
  {
    id: 'NF-08',
    category: 'medium_flow_noise',
    description: '4-person PDAM 420 L/d -> busy Sunday 590 L/d (+170 L/d, 1.40x)',
    expectedTrigger: false,
    intervals: regularHistory([410, 425, 420, 415, 430, 420, 418, 590]),
  },
  {
    id: 'NF-09',
    category: 'medium_flow_noise',
    description: 'Sparse 3-day reading 400 L/d -> 490 L/d (+90 L/d, 1.23x)',
    expectedTrigger: false,
    intervals: [...regularHistory([395, 405, 400, 398, 402, 400, 401]), { days: 3, liters: 1470 }],
  },
  {
    id: 'NF-10',
    category: 'cold_start_or_reset',
    description:
      'Post-METER_REPLACED with only 4 post-reset intervals -> spike 850 L/d blocked by 4/7',
    expectedTrigger: false,
    intervals: [
      ...regularHistory([400, 410, 405, 410, 400, 415, 410]),
      { days: 1, liters: 0, quality: 'METER_REPLACED' },
      ...regularHistory([400, 410, 405, 850]),
    ],
  },

  // C. High-flow household normal variance (2 negatives — MUST NOT trigger)
  {
    id: 'NF-11',
    category: 'high_flow_noise',
    description: '7-person home 1100 L/d -> 1500 L/d (+400 L/d, 1.36x)',
    expectedTrigger: false,
    intervals: regularHistory([1080, 1120, 1100, 1090, 1110, 1100, 1105, 1500]),
  },
  {
    id: 'NF-12',
    category: 'high_flow_noise',
    description: 'Boarding house 1600 L/d -> 2200 L/d (+600 L/d, 1.38x)',
    expectedTrigger: false,
    intervals: regularHistory([1580, 1620, 1600, 1590, 1610, 1600, 1605, 2200]),
  },

  // D. Genuine spikes — low-flow meters (3 positives — MUST trigger)
  {
    id: 'TP-01',
    category: 'low_flow_spike',
    description: '1-person studio 90 L/d -> stuck toilet flapper 210 L/d (+120 L/d, 2.33x)',
    expectedTrigger: true,
    intervals: regularHistory([88, 92, 90, 89, 91, 90, 92, 210]),
  },
  {
    id: 'TP-02',
    category: 'low_flow_spike',
    description: '2-person home 160 L/d -> running outdoor tap 280 L/d (+120 L/d, 1.75x)',
    expectedTrigger: true,
    intervals: regularHistory([155, 165, 160, 158, 162, 160, 161, 280]),
  },
  {
    id: 'TP-03',
    category: 'low_flow_spike',
    description: 'Garden sub-meter 50 L/d -> left-open hose 200 L/d (+150 L/d, 4.00x)',
    expectedTrigger: true,
    contributesToHouseholdTotal: false,
    intervals: regularHistory([48, 52, 50, 49, 51, 50, 52, 200]),
  },

  // E. Genuine spikes — medium & high-flow households (7 positives — MUST trigger)
  {
    id: 'TP-04',
    category: 'medium_flow_spike',
    description: 'Seed Sari PDAM 410 L/d -> 740 L/d (+330 L/d, 1.80x)',
    expectedTrigger: true,
    intervals: regularHistory([400, 420, 390, 420, 410, 420, 400, 420, 420, 740]),
  },
  {
    id: 'TP-05',
    category: 'medium_flow_spike',
    description: '3-person home 320 L/d -> 520 L/d (+200 L/d, 1.63x)',
    expectedTrigger: true,
    intervals: regularHistory([315, 325, 320, 318, 322, 320, 321, 520]),
  },
  {
    id: 'TP-06',
    category: 'medium_flow_spike',
    description: '4-person home 400 L/d -> 620 L/d (+220 L/d, 1.55x)',
    expectedTrigger: true,
    intervals: regularHistory([395, 405, 400, 398, 402, 400, 401, 620]),
  },
  {
    id: 'TP-07',
    category: 'medium_flow_spike',
    description: '5-person home 550 L/d -> 950 L/d (+400 L/d, 1.73x)',
    expectedTrigger: true,
    intervals: regularHistory([540, 560, 550, 545, 555, 550, 552, 950]),
  },
  {
    id: 'TP-08',
    category: 'medium_flow_spike',
    description: 'Sparse 2-day spike 410 L/d -> 680 L/d (+270 L/d, 1.66x)',
    expectedTrigger: true,
    intervals: [...regularHistory([405, 415, 410, 408, 412, 410, 411]), { days: 2, liters: 1360 }],
  },
  {
    id: 'TP-09',
    category: 'high_flow_spike',
    description: '7-person home 1100 L/d -> 1850 L/d (+750 L/d, 1.68x)',
    expectedTrigger: true,
    intervals: regularHistory([1080, 1120, 1100, 1090, 1110, 1100, 1105, 1850]),
  },
  {
    id: 'TP-10',
    category: 'high_flow_spike',
    description: 'Boarding house 1500 L/d -> 2450 L/d (+950 L/d, 1.63x)',
    expectedTrigger: true,
    intervals: regularHistory([1480, 1520, 1500, 1490, 1510, 1500, 1505, 2450]),
  },

  // F. Cold-start & pending reset safety guards (2 negatives — MUST NOT trigger)
  {
    id: 'NF-13',
    category: 'cold_start_or_reset',
    description: 'Pending SUSPECT_RESET pauses anomaly detection',
    expectedTrigger: false,
    intervals: [
      ...regularHistory([400, 410, 405, 410, 400, 415, 410]),
      { days: 1, liters: 0, quality: 'SUSPECT_RESET' },
    ],
  },
  {
    id: 'NF-14',
    category: 'cold_start_or_reset',
    description: 'Cold start 6/7 intervals with 900 L/d spike stays INSUFFICIENT_BASELINE',
    expectedTrigger: false,
    intervals: regularHistory([400, 410, 405, 410, 400, 900]),
  },
];

describe('DEC-014 Per-Meter Anomaly Detection & Empirical Calibration Benchmark (24 Fixtures)', () => {
  it('runs sensitivity sweep across minAbsoluteDeltaLpd candidates and validates calibrated default (100 L/day)', () => {
    const candidates = [25, 50, 75, 100, 120, 150, 200];
    const sweepSummary: Array<{
      minAbsoluteDeltaLpd: number;
      tp: number;
      fp: number;
      tn: number;
      fn: number;
      precision: number;
      recall: number;
      f1: number;
    }> = [];

    for (const minAbsoluteDeltaLpd of candidates) {
      let tp = 0;
      let fp = 0;
      let tn = 0;
      let fn = 0;

      for (const scenario of BENCHMARK_FIXTURES) {
        const meter: MeterInput = {
          id: `meter-${scenario.id}`,
          name: `Meter ${scenario.id}`,
          sourceUnit: 'LITER',
          contributesToHouseholdTotal: scenario.contributesToHouseholdTotal ?? true,
          isActive: true,
        };
        const readings = buildScenarioReadings(meter.id, scenario.intervals);
        const evalRes = evaluateMeterAnomaly({
          householdId: '00000000-0000-4000-8000-000000000099',
          meter,
          readings,
          config: { minAbsoluteDeltaLpd },
        });
        const triggered = evalRes.triggeredAnomaly !== null;

        if (scenario.expectedTrigger && triggered) tp += 1;
        else if (!scenario.expectedTrigger && triggered) fp += 1;
        else if (!scenario.expectedTrigger && !triggered) tn += 1;
        else fn += 1;
      }

      const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
      const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
      const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
      sweepSummary.push({
        minAbsoluteDeltaLpd,
        tp,
        fp,
        tn,
        fn,
        precision: Math.round(precision * 1000) / 1000,
        recall: Math.round(recall * 1000) / 1000,
        f1: Math.round(f1 * 1000) / 1000,
      });
    }

    // Print reproducible empirical table for docs/TESTING.md & PHASE_6A_REPORT.md
    console.table(sweepSummary);

    // Verify low thresholds (< 100) suffer false positives on low-flow jitter,
    // while high thresholds (>= 150) miss genuine low-flow spikes.
    const at25 = sweepSummary.find((s) => s.minAbsoluteDeltaLpd === 25)!;
    expect(at25.fp).toBeGreaterThanOrEqual(5);
    const at150 = sweepSummary.find((s) => s.minAbsoluteDeltaLpd === 150)!;
    expect(at150.fn).toBeGreaterThanOrEqual(2);

    // Calibrated default (100 L/day) achieves 0 FP and 0 FN across all 24 benchmark scenarios
    const calibrated = sweepSummary.find(
      (s) => s.minAbsoluteDeltaLpd === DEFAULT_ANOMALY_CONFIG.minAbsoluteDeltaLpd,
    )!;
    expect(calibrated.minAbsoluteDeltaLpd).toBe(100);
    expect(calibrated.tp).toBe(10);
    expect(calibrated.tn).toBe(14);
    expect(calibrated.fp).toBe(0);
    expect(calibrated.fn).toBe(0);
    expect(calibrated.f1).toBe(1);
  });

  it('produces immutable evidenceSnapshot and strict non-diagnostic wording (never "pipa bocor terdeteksi")', () => {
    const spike = BENCHMARK_FIXTURES.find((s) => s.id === 'TP-04')!;
    const meter: MeterInput = {
      id: 'm-sari',
      name: 'Meteran Utama PDAM',
      sourceUnit: 'CUBIC_METER',
      contributesToHouseholdTotal: true,
      isActive: true,
    };
    const res = evaluateMeterAnomaly({
      householdId: '10000000-0000-4000-8000-000000000010',
      meter,
      readings: buildScenarioReadings(meter.id, spike.intervals),
    });

    expect(res.anomalyBaselineStatus).toBe('READY');
    expect(res.label).toBe('Pemantauan Aktif');
    expect(res.triggeredAnomaly).not.toBeNull();
    expect(res.triggeredAnomaly!.title).toBe(ANOMALY_UI_HEADING);
    expect(res.triggeredAnomaly!.statusLabel).toBe(ANOMALY_UI_STATUS_LABEL);
    expect(res.triggeredAnomaly!.message).toContain('bukan pasti pipa bocor');
    expect(res.triggeredAnomaly!.message.toLowerCase()).not.toContain('pipa bocor terdeteksi');
    expect(res.triggeredAnomaly!.evidenceSnapshot).toMatchObject({
      waterMeterId: 'm-sari',
      meterName: 'Meteran Utama PDAM',
      actualRateLitersPerDay: 740,
      baselineMedianLitersPerDay: 420,
      baselineIntervalCount: 9,
      relativeMultiplier: 1.5,
      minAbsoluteDeltaLpd: 100,
    });
  });

  it('reports INSUFFICIENT_BASELINE ("Pola normal: 6 dari 7 catatan") and RESET_PENDING candidly', () => {
    const coldStart = BENCHMARK_FIXTURES.find((s) => s.id === 'NF-14')!;
    const coldRes = evaluateMeterAnomaly({
      householdId: '10000000-0000-4000-8000-000000000010',
      meter: {
        id: 'm-cold',
        name: 'Meteran Baru',
        sourceUnit: 'LITER',
        contributesToHouseholdTotal: true,
        isActive: true,
      },
      readings: buildScenarioReadings('m-cold', coldStart.intervals),
    });
    expect(coldRes.anomalyBaselineStatus).toBe('INSUFFICIENT_BASELINE');
    expect(coldRes.validIntervalsCount).toBe(6);
    expect(coldRes.label).toBe('Pola normal: 6 dari 7 catatan');
    expect(coldRes.triggeredAnomaly).toBeNull();

    const resetPending = BENCHMARK_FIXTURES.find((s) => s.id === 'NF-13')!;
    const resetRes = evaluateMeterAnomaly({
      householdId: '10000000-0000-4000-8000-000000000010',
      meter: {
        id: 'm-reset',
        name: 'Meteran Reset',
        sourceUnit: 'LITER',
        contributesToHouseholdTotal: true,
        isActive: true,
      },
      readings: buildScenarioReadings('m-reset', resetPending.intervals),
    });
    expect(resetRes.anomalyBaselineStatus).toBe('RESET_PENDING');
    expect(resetRes.label).toBe('Perlu Konfirmasi Meteran');
    expect(resetRes.triggeredAnomaly).toBeNull();
  });
});
