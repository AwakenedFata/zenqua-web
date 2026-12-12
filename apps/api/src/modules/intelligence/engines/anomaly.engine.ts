import { type AlertSeverity } from '../../../generated/prisma/enums.js';
import {
  computeMeterIntervals,
  type MeterInput,
  type ReadingInput,
  type UsageInterval,
} from './consumption.engine.js';

export type AnomalyBaselineStatus = 'INSUFFICIENT_BASELINE' | 'RESET_PENDING' | 'READY';

export interface AnomalyConfig {
  requiredBaselineIntervals: number;
  maxBaselineWindowIntervals: number;
  relativeMultiplier: number;
  minAbsoluteDeltaLpd: number;
}

/**
 * Calibrated defaults validated by the DEC-014 benchmark sensitivity sweep
 * (`anomaly-calibration.benchmark.test.ts` across 24 low/medium/high-flow & noise fixtures).
 */
export const DEFAULT_ANOMALY_CONFIG: AnomalyConfig = {
  requiredBaselineIntervals: 7,
  maxBaselineWindowIntervals: 30,
  relativeMultiplier: 1.5,
  minAbsoluteDeltaLpd: 100,
};

export const ANOMALY_UI_HEADING = 'Pemakaian Lebih Tinggi dari Biasanya';
export const ANOMALY_UI_STATUS_LABEL = 'Pemakaian tidak biasa (kemungkinan anomali)';
export const ANOMALY_NON_DIAGNOSTIC_NOTICE =
  'Ini menandakan pemakaian lebih tinggi dari biasanya, bukan pasti pipa bocor. Periksa keran, tangki toilet, atau aktivitas rumah pada tanggal tersebut.';

export interface AnomalyEvidenceSnapshot {
  householdId: string;
  waterMeterId: string;
  meterName: string;
  contributesToHouseholdTotal: boolean;
  startReadingId: string;
  endReadingId: string;
  intervalStartAt: string;
  intervalEndAt: string;
  durationDays: number;
  deltaLiters: string;
  actualRateLitersPerDay: number;
  baselineMedianLitersPerDay: number;
  baselineIntervalCount: number;
  relativeMultiplier: number;
  minAbsoluteDeltaLpd: number;
  relativeRatio: number;
  absoluteDeltaLitersPerDay: number;
  triggerReason: string;
  statusLabel: typeof ANOMALY_UI_STATUS_LABEL;
  nonDiagnosticNotice: typeof ANOMALY_NON_DIAGNOSTIC_NOTICE;
}

export interface TriggeredAnomalyCandidate {
  severity: AlertSeverity;
  title: string;
  statusLabel: typeof ANOMALY_UI_STATUS_LABEL;
  message: string;
  evidenceSnapshot: AnomalyEvidenceSnapshot;
}

export interface MeterAnomalyEvaluation {
  waterMeterId: string;
  meterName: string;
  contributesToHouseholdTotal: boolean;
  meterRoleLabel: 'Meteran Utama' | 'Meteran Tambahan';
  anomalyBaselineStatus: AnomalyBaselineStatus;
  validIntervalsCount: number;
  requiredIntervals: number;
  label: string;
  baselineMedianLitersPerDay: number | null;
  latestIntervalRateLitersPerDay: number | null;
  relativeMultiplier: number;
  minAbsoluteDeltaLpd: number;
  triggeredAnomaly: TriggeredAnomalyCandidate | null;
}

function fmtId(value: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return Math.round(raw * 1000) / 1000;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function classifySeverity(
  relativeRatio: number,
  absoluteDeltaLpd: number,
  minAbsoluteDeltaLpd: number,
): AlertSeverity {
  if (relativeRatio >= 2.2 && absoluteDeltaLpd >= minAbsoluteDeltaLpd * 2) {
    return 'HIGH';
  }
  if (relativeRatio >= 1.75 || absoluteDeltaLpd >= minAbsoluteDeltaLpd * 1.5) {
    return 'MEDIUM';
  }
  return 'LOW';
}

export interface EvaluateMeterAnomalyInput {
  householdId: string;
  meter: MeterInput;
  readings: readonly ReadingInput[];
  config?: Partial<AnomalyConfig>;
  /**
   * When true, evaluates the latest post-reset interval against the preceding
   * `>= requiredBaselineIntervals` historical intervals on the same meter.
   */
  evaluateLatestInterval?: boolean;
}

export function evaluateMeterAnomaly(input: EvaluateMeterAnomalyInput): MeterAnomalyEvaluation {
  const cfg: AnomalyConfig = {
    ...DEFAULT_ANOMALY_CONFIG,
    ...(input.config ?? {}),
  };

  const intervalRes = computeMeterIntervals(input.readings);
  const postReset = intervalRes.postResetIntervals;
  const latestInterval: UsageInterval | null =
    postReset.length > 0 ? postReset[postReset.length - 1]! : null;
  const roleLabel = input.meter.contributesToHouseholdTotal ? 'Meteran Utama' : 'Meteran Tambahan';

  if (intervalRes.hasPendingReset) {
    return {
      waterMeterId: input.meter.id,
      meterName: input.meter.name,
      contributesToHouseholdTotal: input.meter.contributesToHouseholdTotal,
      meterRoleLabel: roleLabel,
      anomalyBaselineStatus: 'RESET_PENDING',
      validIntervalsCount: postReset.length,
      requiredIntervals: cfg.requiredBaselineIntervals,
      label: 'Perlu Konfirmasi Meteran',
      baselineMedianLitersPerDay: null,
      latestIntervalRateLitersPerDay: latestInterval ? latestInterval.rateLitersPerDay : null,
      relativeMultiplier: cfg.relativeMultiplier,
      minAbsoluteDeltaLpd: cfg.minAbsoluteDeltaLpd,
      triggeredAnomaly: null,
    };
  }

  // If evaluating the latest interval for anomaly trigger, its historical baseline MUST exclude
  // the candidate interval itself so a spike does not contaminate its own median!
  const evaluateLatest = input.evaluateLatestInterval ?? true;
  const historicalForCandidate =
    evaluateLatest && postReset.length > cfg.requiredBaselineIntervals
      ? postReset.slice(
          Math.max(0, postReset.length - 1 - cfg.maxBaselineWindowIntervals),
          postReset.length - 1,
        )
      : postReset.slice(-cfg.maxBaselineWindowIntervals);

  if (postReset.length < cfg.requiredBaselineIntervals) {
    return {
      waterMeterId: input.meter.id,
      meterName: input.meter.name,
      contributesToHouseholdTotal: input.meter.contributesToHouseholdTotal,
      meterRoleLabel: roleLabel,
      anomalyBaselineStatus: 'INSUFFICIENT_BASELINE',
      validIntervalsCount: postReset.length,
      requiredIntervals: cfg.requiredBaselineIntervals,
      label: `Pola normal: ${postReset.length} dari ${cfg.requiredBaselineIntervals} catatan`,
      baselineMedianLitersPerDay: null,
      latestIntervalRateLitersPerDay: latestInterval ? latestInterval.rateLitersPerDay : null,
      relativeMultiplier: cfg.relativeMultiplier,
      minAbsoluteDeltaLpd: cfg.minAbsoluteDeltaLpd,
      triggeredAnomaly: null,
    };
  }

  const baselineMedian = computeMedian(historicalForCandidate.map((i) => i.rateLitersPerDay));

  let triggeredAnomaly: TriggeredAnomalyCandidate | null = null;
  if (
    evaluateLatest &&
    latestInterval &&
    postReset.length > cfg.requiredBaselineIntervals &&
    historicalForCandidate.length >= cfg.requiredBaselineIntervals
  ) {
    const actualRate = latestInterval.rateLitersPerDay;
    const absoluteDelta = round3(actualRate - baselineMedian);
    const relativeThreshold = baselineMedian * cfg.relativeMultiplier;
    const relativeRatio =
      baselineMedian > 0 ? round3(actualRate / baselineMedian) : actualRate > 0 ? 99 : 0;

    if (actualRate >= relativeThreshold && absoluteDelta >= cfg.minAbsoluteDeltaLpd) {
      const severity = classifySeverity(relativeRatio, absoluteDelta, cfg.minAbsoluteDeltaLpd);
      const triggerReason = `Rata-rata ${fmtId(actualRate, 1)} L/hari mencapai ${fmtId(relativeRatio, 2)}x kebiasaan normal (${fmtId(baselineMedian, 1)} L/hari) dengan selisih +${fmtId(absoluteDelta, 1)} L/hari (>= ${fmtId(cfg.relativeMultiplier, 1)}x dan >= +${fmtId(cfg.minAbsoluteDeltaLpd, 0)} L/hari).`;

      const evidenceSnapshot: AnomalyEvidenceSnapshot = {
        householdId: input.householdId,
        waterMeterId: input.meter.id,
        meterName: input.meter.name,
        contributesToHouseholdTotal: input.meter.contributesToHouseholdTotal,
        startReadingId: latestInterval.startReadingId,
        endReadingId: latestInterval.endReadingId,
        intervalStartAt: latestInterval.startAt.toISOString(),
        intervalEndAt: latestInterval.endAt.toISOString(),
        durationDays: latestInterval.durationDays,
        deltaLiters: latestInterval.deltaLiters,
        actualRateLitersPerDay: actualRate,
        baselineMedianLitersPerDay: baselineMedian,
        baselineIntervalCount: historicalForCandidate.length,
        relativeMultiplier: cfg.relativeMultiplier,
        minAbsoluteDeltaLpd: cfg.minAbsoluteDeltaLpd,
        relativeRatio,
        absoluteDeltaLitersPerDay: absoluteDelta,
        triggerReason,
        statusLabel: ANOMALY_UI_STATUS_LABEL,
        nonDiagnosticNotice: ANOMALY_NON_DIAGNOSTIC_NOTICE,
      };

      triggeredAnomaly = {
        severity,
        title: ANOMALY_UI_HEADING,
        statusLabel: ANOMALY_UI_STATUS_LABEL,
        message: `${input.meter.name}: rata-rata ${fmtId(actualRate, 1)} L/hari dibanding kebiasaan normal ${fmtId(baselineMedian, 1)} L/hari (${fmtId(relativeRatio, 2)}x). ${ANOMALY_NON_DIAGNOSTIC_NOTICE}`,
        evidenceSnapshot,
      };
    }
  }

  return {
    waterMeterId: input.meter.id,
    meterName: input.meter.name,
    contributesToHouseholdTotal: input.meter.contributesToHouseholdTotal,
    meterRoleLabel: roleLabel,
    anomalyBaselineStatus: 'READY',
    validIntervalsCount: postReset.length,
    requiredIntervals: cfg.requiredBaselineIntervals,
    label: 'Pemantauan Aktif',
    baselineMedianLitersPerDay: baselineMedian,
    latestIntervalRateLitersPerDay: latestInterval ? latestInterval.rateLitersPerDay : null,
    relativeMultiplier: cfg.relativeMultiplier,
    minAbsoluteDeltaLpd: cfg.minAbsoluteDeltaLpd,
    triggeredAnomaly,
  };
}
