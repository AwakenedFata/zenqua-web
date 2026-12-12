import {
  formatScaledDecimal,
  parseNonNegativeDecimalToScaled,
} from '../../../common/volume/volume.util.js';
import { type ReadingQualityStatus, type VolumeUnit } from '../../../generated/prisma/enums.js';
import {
  addDaysToDateString,
  daysBetweenInclusive,
  enumerateLocalDates,
  MS_PER_DAY,
  zonedDayBoundsUtc,
} from './timezone.util.js';

export const DIRECT_MEASUREMENT_MAX_DAYS = 1.25; // <= 30 hours qualifies as direct daily reading (Catatan Langsung)

export type MeasurementKind = 'MEASURED' | 'ESTIMATED';
export type AggregateMeasurementKind = 'MEASURED' | 'ESTIMATED' | 'MIXED' | 'NONE';

export interface MeterInput {
  id: string;
  name: string;
  locationLabel?: string | null;
  sourceUnit: VolumeUnit;
  contributesToHouseholdTotal: boolean;
  isActive: boolean;
}

export interface ReadingInput {
  id: string;
  waterMeterId: string;
  recordedAt: Date;
  rawValue: string;
  rawUnit: VolumeUnit;
  canonicalLiters: string;
  qualityStatus: ReadingQualityStatus;
  notes?: string | null;
}

export interface GoalInput {
  effectiveFrom: string; // YYYY-MM-DD in household timezone
  targetLitersPerDay: string;
}

export interface UsageInterval {
  waterMeterId: string;
  startReadingId: string;
  endReadingId: string;
  startAt: Date;
  endAt: Date;
  deltaLitersScaled: bigint;
  deltaLiters: string;
  durationDays: number;
  rateLitersPerDay: number;
  rateLitersPerDayFormatted: string;
  measurementKind: MeasurementKind;
  measurementLabel: 'Catatan Langsung' | 'Perkiraan Harian';
}

export interface MeterIntervalResult {
  allValidIntervals: UsageInterval[];
  postResetIntervals: UsageInterval[];
  resetBoundaryCount: number;
  hasPendingReset: boolean;
  latestReadingAt: Date | null;
}

export interface DailySeriesBucket {
  date: string;
  liters: string;
  targetLiters: string | null;
  measurementKind: MeasurementKind | 'NONE';
  measurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | null;
  intervalSpanDaysMax: number;
  contributingIntervalCount: number;
}

export interface MeterBreakdownRow {
  waterMeterId: string;
  meterName: string;
  locationLabel: string | null;
  sourceUnit: VolumeUnit;
  contributesToHouseholdTotal: boolean;
  meterRoleLabel: 'Meteran Utama' | 'Meteran Tambahan';
  isActive: boolean;
  totalLiters: string;
  dailyAverageLiters: string | null;
  measurementKind: AggregateMeasurementKind;
  measurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null;
  validIntervalsInPeriod: number;
  measuredSpanDaysInPeriod: number;
  lastReadingAt: string | null;
}

export interface PriorPeriodComparison {
  status: 'AVAILABLE' | 'INSUFFICIENT_PRIOR_DATA';
  previousFromDate: string;
  previousToDate: string;
  previousTotalLiters: string | null;
  deltaLiters: string | null;
  deltaPercent: number | null;
}

export interface HouseholdAnalyticsResult {
  timezone: string;
  fromDate: string;
  toDate: string;
  periodDays: number;
  contributingMetersCount: number;
  excludedSubMetersCount: number;
  totalLiters: string;
  dailyAverageLiters: string | null;
  measuredDaysInPeriod: number;
  measuredIntervalsInPeriod: number;
  dataMeasurementKind: AggregateMeasurementKind;
  dataMeasurementLabel: 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null;
  activeTargetLitersPerDay: string | null;
  periodTargetLiters: string | null;
  targetVarianceLiters: string | null;
  targetStatus: 'ON_TARGET' | 'OVER_TARGET' | 'NO_TARGET';
  priorPeriodComparison: PriorPeriodComparison;
  series: DailySeriesBucket[];
  perMeterBreakdown: MeterBreakdownRow[];
  lastReadingAt: string | null;
}

function roundTo3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function formatNumberTo3(value: number): string {
  return roundTo3(value).toFixed(3);
}

function toAggregateLabel(
  kind: AggregateMeasurementKind,
): 'Catatan Langsung' | 'Perkiraan Harian' | 'Campuran' | null {
  if (kind === 'MEASURED') return 'Catatan Langsung';
  if (kind === 'ESTIMATED') return 'Perkiraan Harian';
  if (kind === 'MIXED') return 'Campuran';
  return null;
}

function combineMeasurementKinds(
  hasMeasured: boolean,
  hasEstimated: boolean,
): AggregateMeasurementKind {
  if (hasMeasured && hasEstimated) return 'MIXED';
  if (hasMeasured) return 'MEASURED';
  if (hasEstimated) return 'ESTIMATED';
  return 'NONE';
}

export function computeMeterIntervals(readings: readonly ReadingInput[]): MeterIntervalResult {
  if (readings.length === 0) {
    return {
      allValidIntervals: [],
      postResetIntervals: [],
      resetBoundaryCount: 0,
      hasPendingReset: false,
      latestReadingAt: null,
    };
  }

  const sorted = [...readings].sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
  const allValidIntervals: UsageInterval[] = [];
  let postResetIntervals: UsageInterval[] = [];
  let resetBoundaryCount = 0;

  let prev: ReadingInput | null = null;
  let prevScaled: bigint | null = null;

  for (const curr of sorted) {
    const currScaled = parseNonNegativeDecimalToScaled(curr.canonicalLiters, 'canonicalLiters');

    if (curr.qualityStatus === 'SUSPECT_RESET') {
      resetBoundaryCount += 1;
      prev = null;
      prevScaled = null;
      postResetIntervals = [];
      continue;
    }

    if (curr.qualityStatus === 'METER_REPLACED') {
      resetBoundaryCount += 1;
      // New baseline stream starts cleanly from this replacement reading
      prev = curr;
      prevScaled = currScaled;
      postResetIntervals = [];
      continue;
    }

    if (prev !== null && prevScaled !== null) {
      const durationMs = curr.recordedAt.getTime() - prev.recordedAt.getTime();
      if (durationMs > 0 && currScaled >= prevScaled) {
        const deltaScaled = currScaled - prevScaled;
        const durationDays = durationMs / MS_PER_DAY;
        const deltaLitersNum = Number(deltaScaled) / 1000;
        const rateLpd = roundTo3(deltaLitersNum / durationDays);
        const measurementKind: MeasurementKind =
          durationDays <= DIRECT_MEASUREMENT_MAX_DAYS ? 'MEASURED' : 'ESTIMATED';

        const interval: UsageInterval = {
          waterMeterId: curr.waterMeterId,
          startReadingId: prev.id,
          endReadingId: curr.id,
          startAt: prev.recordedAt,
          endAt: curr.recordedAt,
          deltaLitersScaled: deltaScaled,
          deltaLiters: formatScaledDecimal(deltaScaled),
          durationDays: Math.round(durationDays * 10000) / 10000,
          rateLitersPerDay: rateLpd,
          rateLitersPerDayFormatted: formatNumberTo3(rateLpd),
          measurementKind,
          measurementLabel:
            measurementKind === 'MEASURED' ? 'Catatan Langsung' : 'Perkiraan Harian',
        };

        allValidIntervals.push(interval);
        postResetIntervals.push(interval);
      } else if (currScaled < prevScaled) {
        // Defensive guard against corrupted historical rows: never calculate negative usage
        resetBoundaryCount += 1;
        postResetIntervals = [];
      }
    }

    prev = curr;
    prevScaled = currScaled;
  }

  const latest = sorted[sorted.length - 1]!;
  return {
    allValidIntervals,
    postResetIntervals,
    resetBoundaryCount,
    hasPendingReset: latest.qualityStatus === 'SUSPECT_RESET',
    latestReadingAt: latest.recordedAt,
  };
}

function resolveTargetForDate(
  sortedGoalsDesc: readonly GoalInput[],
  dateStr: string,
): string | null {
  for (const g of sortedGoalsDesc) {
    if (g.effectiveFrom <= dateStr) {
      return g.targetLitersPerDay;
    }
  }
  return null;
}

interface WindowAllocation {
  totalScaled: bigint;
  measuredDays: number;
  overlappingIntervalCount: number;
  hasMeasured: boolean;
  hasEstimated: boolean;
  dailyBuckets: Map<
    string,
    {
      scaled: bigint;
      hasMeasured: boolean;
      hasEstimated: boolean;
      maxSpanDays: number;
      intervalCount: number;
    }
  >;
}

function allocateIntervalsToDateRange(
  intervals: readonly UsageInterval[],
  dates: readonly string[],
  timeZone: string,
): WindowAllocation {
  const dailyBuckets = new Map<
    string,
    {
      scaled: bigint;
      hasMeasured: boolean;
      hasEstimated: boolean;
      maxSpanDays: number;
      intervalCount: number;
    }
  >();

  const dayBounds = dates.map((d) => {
    const bounds = zonedDayBoundsUtc(d, timeZone);
    dailyBuckets.set(d, {
      scaled: 0n,
      hasMeasured: false,
      hasEstimated: false,
      maxSpanDays: 0,
      intervalCount: 0,
    });
    return { date: d, startMs: bounds.startUtc.getTime(), endMs: bounds.endUtc.getTime() };
  });

  if (dayBounds.length === 0) {
    return {
      totalScaled: 0n,
      measuredDays: 0,
      overlappingIntervalCount: 0,
      hasMeasured: false,
      hasEstimated: false,
      dailyBuckets,
    };
  }

  const windowStartMs = dayBounds[0]!.startMs;
  const windowEndMs = dayBounds[dayBounds.length - 1]!.endMs;

  let totalScaled = 0n;
  let overlappingIntervalCount = 0;
  let hasMeasured = false;
  let hasEstimated = false;
  const clampedSpans: Array<[number, number]> = [];

  for (const interval of intervals) {
    const intStart = interval.startAt.getTime();
    const intEnd = interval.endAt.getTime();
    const durationMs = intEnd - intStart;
    if (durationMs <= 0) continue;

    if (intEnd <= windowStartMs || intStart >= windowEndMs) {
      continue;
    }

    overlappingIntervalCount += 1;
    clampedSpans.push([Math.max(intStart, windowStartMs), Math.min(intEnd, windowEndMs)]);

    if (interval.measurementKind === 'MEASURED') hasMeasured = true;
    else hasEstimated = true;

    for (const day of dayBounds) {
      const overlapStart = Math.max(intStart, day.startMs);
      const overlapEnd = Math.min(intEnd, day.endMs);
      const overlapMs = overlapEnd - overlapStart;
      if (overlapMs <= 0) continue;

      const allocScaled =
        overlapMs === durationMs
          ? interval.deltaLitersScaled
          : (interval.deltaLitersScaled * BigInt(overlapMs) + BigInt(durationMs) / 2n) /
            BigInt(durationMs);

      totalScaled += allocScaled;
      const bucket = dailyBuckets.get(day.date)!;
      bucket.scaled += allocScaled;
      bucket.intervalCount += 1;
      bucket.maxSpanDays = Math.max(bucket.maxSpanDays, interval.durationDays);
      if (interval.measurementKind === 'MEASURED') bucket.hasMeasured = true;
      else bucket.hasEstimated = true;
    }
  }

  // Exact union duration across all overlapping intervals so two simultaneous contributing meters
  // covering the exact same 24h window yield 1.00 measured day (never double-counted as 2 days).
  let unionOverlapMs = 0;
  if (clampedSpans.length > 0) {
    clampedSpans.sort((a, b) => a[0] - b[0]);
    let curStart = clampedSpans[0]![0];
    let curEnd = clampedSpans[0]![1];
    for (let i = 1; i < clampedSpans.length; i += 1) {
      const [s, e] = clampedSpans[i]!;
      if (s <= curEnd) {
        curEnd = Math.max(curEnd, e);
      } else {
        unionOverlapMs += curEnd - curStart;
        curStart = s;
        curEnd = e;
      }
    }
    unionOverlapMs += curEnd - curStart;
  }

  const measuredDays = Math.round((unionOverlapMs / MS_PER_DAY) * 100) / 100;

  return {
    totalScaled,
    measuredDays,
    overlappingIntervalCount,
    hasMeasured,
    hasEstimated,
    dailyBuckets,
  };
}

export interface BuildHouseholdAnalyticsInput {
  timezone: string;
  fromDate: string;
  toDate: string;
  meters: readonly MeterInput[];
  readings: readonly ReadingInput[];
  goals: readonly GoalInput[];
  filterWaterMeterId?: string;
}

export function buildHouseholdAnalytics(
  input: BuildHouseholdAnalyticsInput,
): HouseholdAnalyticsResult {
  const dates = enumerateLocalDates(input.fromDate, input.toDate);
  const periodDays = dates.length;
  const sortedGoalsDesc = [...input.goals].sort((a, b) =>
    b.effectiveFrom.localeCompare(a.effectiveFrom),
  );

  // Group readings by meterId
  const readingsByMeter = new Map<string, ReadingInput[]>();
  let latestReadingAt: Date | null = null;
  for (const r of input.readings) {
    const arr = readingsByMeter.get(r.waterMeterId) ?? [];
    arr.push(r);
    readingsByMeter.set(r.waterMeterId, arr);
    if (!latestReadingAt || r.recordedAt.getTime() > latestReadingAt.getTime()) {
      latestReadingAt = r.recordedAt;
    }
  }

  const contributingMeters = input.meters.filter(
    (m) => m.isActive && m.contributesToHouseholdTotal,
  );
  const excludedSubMeters = input.meters.filter((m) => !m.contributesToHouseholdTotal);

  const selectedMeters = input.filterWaterMeterId
    ? input.meters.filter((m) => m.id === input.filterWaterMeterId)
    : contributingMeters;

  const intervalsByMeter = new Map<string, MeterIntervalResult>();
  for (const meter of input.meters) {
    intervalsByMeter.set(meter.id, computeMeterIntervals(readingsByMeter.get(meter.id) ?? []));
  }

  // Per-meter breakdown across all household meters
  const perMeterBreakdown: MeterBreakdownRow[] = input.meters.map((meter) => {
    const mRes = intervalsByMeter.get(meter.id)!;
    const alloc = allocateIntervalsToDateRange(mRes.allValidIntervals, dates, input.timezone);
    const kind = combineMeasurementKinds(alloc.hasMeasured, alloc.hasEstimated);
    const avgLpd =
      alloc.measuredDays > 0
        ? formatNumberTo3(Number(alloc.totalScaled) / 1000 / alloc.measuredDays)
        : null;

    return {
      waterMeterId: meter.id,
      meterName: meter.name,
      locationLabel: meter.locationLabel ?? null,
      sourceUnit: meter.sourceUnit,
      contributesToHouseholdTotal: meter.contributesToHouseholdTotal,
      meterRoleLabel: meter.contributesToHouseholdTotal ? 'Meteran Utama' : 'Meteran Tambahan',
      isActive: meter.isActive,
      totalLiters: formatScaledDecimal(alloc.totalScaled),
      dailyAverageLiters: avgLpd,
      measurementKind: kind,
      measurementLabel: toAggregateLabel(kind),
      validIntervalsInPeriod: alloc.overlappingIntervalCount,
      measuredSpanDaysInPeriod: alloc.measuredDays,
      lastReadingAt: mRes.latestReadingAt ? mRes.latestReadingAt.toISOString() : null,
    };
  });

  // Aggregate strictly over selectedMeters (default: active contributing independent meters ONLY per DEC-016)
  const selectedIntervals: UsageInterval[] = [];
  for (const m of selectedMeters) {
    selectedIntervals.push(...(intervalsByMeter.get(m.id)?.allValidIntervals ?? []));
  }

  const currentAlloc = allocateIntervalsToDateRange(selectedIntervals, dates, input.timezone);
  const dataMeasurementKind = combineMeasurementKinds(
    currentAlloc.hasMeasured,
    currentAlloc.hasEstimated,
  );

  let periodTargetScaled = 0n;
  let hasAnyTarget = false;
  let measuredTargetSum = 0;
  let measuredTargetDays = 0;
  const series: DailySeriesBucket[] = dates.map((dateStr) => {
    const bucket = currentAlloc.dailyBuckets.get(dateStr)!;
    const dayTarget = resolveTargetForDate(sortedGoalsDesc, dateStr);
    if (dayTarget !== null) {
      hasAnyTarget = true;
      periodTargetScaled += parseNonNegativeDecimalToScaled(dayTarget, 'targetLitersPerDay');
      if (bucket.intervalCount > 0) {
        measuredTargetSum += Number(dayTarget);
        measuredTargetDays += 1;
      }
    }

    let kind: MeasurementKind | 'NONE' = 'NONE';
    let label: 'Catatan Langsung' | 'Perkiraan Harian' | null = null;
    if (bucket.intervalCount > 0) {
      // If any contributing interval on this day is a multi-day estimate, tag the day honestly as Perkiraan Harian
      if (bucket.hasEstimated) {
        kind = 'ESTIMATED';
        label = 'Perkiraan Harian';
      } else {
        kind = 'MEASURED';
        label = 'Catatan Langsung';
      }
    }

    return {
      date: dateStr,
      liters: formatScaledDecimal(bucket.scaled),
      targetLiters: dayTarget,
      measurementKind: kind,
      measurementLabel: label,
      intervalSpanDaysMax: Math.round(bucket.maxSpanDays * 100) / 100,
      contributingIntervalCount: bucket.intervalCount,
    };
  });

  const activeTargetLitersPerDay =
    dates.length > 0 ? resolveTargetForDate(sortedGoalsDesc, dates[dates.length - 1]!) : null;
  const periodTargetLiters = hasAnyTarget ? formatScaledDecimal(periodTargetScaled) : null;

  const dailyAverageLiters =
    currentAlloc.measuredDays > 0
      ? formatNumberTo3(Number(currentAlloc.totalScaled) / 1000 / currentAlloc.measuredDays)
      : null;

  let targetVarianceLiters: string | null = null;
  let targetStatus: 'ON_TARGET' | 'OVER_TARGET' | 'NO_TARGET' = 'NO_TARGET';
  if (hasAnyTarget) {
    if (currentAlloc.measuredDays > 0) {
      // Compare measured consumption against the effective-dated target budget for the measured span (K-2),
      // avoiding false ON_TARGET statuses when a 14d/30d window is only partially populated.
      const effectiveMeasuredDailyTarget =
        measuredTargetDays > 0
          ? measuredTargetSum / measuredTargetDays
          : Number(activeTargetLitersPerDay ?? 0);
      const measuredBudgetScaled =
        currentAlloc.measuredDays === periodDays
          ? periodTargetScaled
          : BigInt(Math.round(effectiveMeasuredDailyTarget * currentAlloc.measuredDays * 1000));
      const diffScaled = currentAlloc.totalScaled - measuredBudgetScaled;
      targetVarianceLiters = formatScaledDecimal(diffScaled);
      targetStatus = diffScaled <= 0n ? 'ON_TARGET' : 'OVER_TARGET';
    } else {
      const diffScaled = currentAlloc.totalScaled - periodTargetScaled;
      targetVarianceLiters = formatScaledDecimal(diffScaled);
      targetStatus = 'ON_TARGET';
    }
  }

  // Prior equal-length period comparison
  const spanLen = Math.max(1, daysBetweenInclusive(input.fromDate, input.toDate));
  const previousToDate = addDaysToDateString(input.fromDate, -1);
  const previousFromDate = addDaysToDateString(previousToDate, -(spanLen - 1));
  const prevDates = enumerateLocalDates(previousFromDate, previousToDate);
  const prevAlloc = allocateIntervalsToDateRange(selectedIntervals, prevDates, input.timezone);

  let priorPeriodComparison: PriorPeriodComparison;
  if (prevAlloc.overlappingIntervalCount === 0 || prevAlloc.totalScaled === 0n) {
    priorPeriodComparison = {
      status: 'INSUFFICIENT_PRIOR_DATA',
      previousFromDate,
      previousToDate,
      previousTotalLiters: null,
      deltaLiters: null,
      deltaPercent: null,
    };
  } else {
    const deltaScaled = currentAlloc.totalScaled - prevAlloc.totalScaled;
    const pct =
      Math.round(
        ((Number(deltaScaled) / Number(prevAlloc.totalScaled)) * 100 + Number.EPSILON) * 10,
      ) / 10;
    priorPeriodComparison = {
      status: 'AVAILABLE',
      previousFromDate,
      previousToDate,
      previousTotalLiters: formatScaledDecimal(prevAlloc.totalScaled),
      deltaLiters: formatScaledDecimal(deltaScaled),
      deltaPercent: pct,
    };
  }

  return {
    timezone: input.timezone,
    fromDate: input.fromDate,
    toDate: input.toDate,
    periodDays,
    contributingMetersCount: contributingMeters.length,
    excludedSubMetersCount: excludedSubMeters.length,
    totalLiters: formatScaledDecimal(currentAlloc.totalScaled),
    dailyAverageLiters,
    measuredDaysInPeriod: currentAlloc.measuredDays,
    measuredIntervalsInPeriod: currentAlloc.overlappingIntervalCount,
    dataMeasurementKind,
    dataMeasurementLabel: toAggregateLabel(dataMeasurementKind),
    activeTargetLitersPerDay,
    periodTargetLiters,
    targetVarianceLiters,
    targetStatus,
    priorPeriodComparison,
    series,
    perMeterBreakdown,
    lastReadingAt: latestReadingAt ? latestReadingAt.toISOString() : null,
  };
}
