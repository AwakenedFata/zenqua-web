export type ForecastSufficiencyStatus = 'INSUFFICIENT' | 'LOW_CONFIDENCE' | 'USABLE';

export interface ForecastThresholds {
  minIntervals: number;
  minSpanDays: number;
  usableIntervals: number;
  usableSpanDays: number;
}

export const DEFAULT_FORECAST_THRESHOLDS: ForecastThresholds = {
  minIntervals: 2,
  minSpanDays: 3,
  usableIntervals: 3,
  usableSpanDays: 7,
};

export interface ForecastInput {
  alreadyMeasuredPeriodLiters: number;
  measuredDailyAverageLiters: number | null;
  remainingDaysInPeriod: number;
  measuredIntervals: number;
  measuredSpanDays: number;
  thresholds?: Partial<ForecastThresholds>;
}

export interface ForecastResult {
  forecastSufficiencyStatus: ForecastSufficiencyStatus;
  projectedTotalLiters: string | null;
  measuredDailyAverageLiters: string | null;
  alreadyMeasuredPeriodLiters: string;
  remainingDaysInPeriod: number;
  measuredIntervals: number;
  measuredSpanDays: number;
  isEstimated: true;
  label: 'Perkiraan Belum Tersedia' | 'Perkiraan Awal' | 'Perkiraan Bulan Ini';
  coverageNote: string;
}

function fmt3(n: number): string {
  return (Math.round(n * 1000) / 1000).toFixed(3);
}

function fmtIdNumber(n: number, maxFractionDigits = 1): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(n);
}

/**
 * Computes transparent household usage projection strictly decoupled from
 * per-meter anomaly detection's 7-interval baseline rule (DEC-014).
 */
export function computeHouseholdForecast(input: ForecastInput): ForecastResult {
  const cfg: ForecastThresholds = {
    ...DEFAULT_FORECAST_THRESHOLDS,
    ...(input.thresholds ?? {}),
  };

  const remainingDays = Math.max(0, input.remainingDaysInPeriod);
  const spanRounded = Math.round(input.measuredSpanDays * 100) / 100;
  const alreadyMeasured = Math.max(0, input.alreadyMeasuredPeriodLiters);

  if (
    input.measuredDailyAverageLiters === null ||
    input.measuredIntervals < cfg.minIntervals ||
    input.measuredSpanDays < cfg.minSpanDays
  ) {
    return {
      forecastSufficiencyStatus: 'INSUFFICIENT',
      projectedTotalLiters: null,
      measuredDailyAverageLiters:
        input.measuredDailyAverageLiters === null ? null : fmt3(input.measuredDailyAverageLiters),
      alreadyMeasuredPeriodLiters: fmt3(alreadyMeasured),
      remainingDaysInPeriod: remainingDays,
      measuredIntervals: input.measuredIntervals,
      measuredSpanDays: spanRounded,
      isEstimated: true,
      label: 'Perkiraan Belum Tersedia',
      coverageNote: `Catat minimal ${cfg.minIntervals} kali dalam ${cfg.minSpanDays} hari agar perkiraan bulan ini muncul.`,
    };
  }

  const projected = alreadyMeasured + input.measuredDailyAverageLiters * remainingDays;

  if (
    input.measuredIntervals < cfg.usableIntervals ||
    input.measuredSpanDays < cfg.usableSpanDays
  ) {
    return {
      forecastSufficiencyStatus: 'LOW_CONFIDENCE',
      projectedTotalLiters: fmt3(projected),
      measuredDailyAverageLiters: fmt3(input.measuredDailyAverageLiters),
      alreadyMeasuredPeriodLiters: fmt3(alreadyMeasured),
      remainingDaysInPeriod: remainingDays,
      measuredIntervals: input.measuredIntervals,
      measuredSpanDays: spanRounded,
      isEstimated: true,
      label: 'Perkiraan Awal',
      coverageNote: `Baru dari ${fmtIdNumber(spanRounded, 1)} hari catatan (${input.measuredIntervals} catatan berkala), angkanya masih bisa berubah.`,
    };
  }

  return {
    forecastSufficiencyStatus: 'USABLE',
    projectedTotalLiters: fmt3(projected),
    measuredDailyAverageLiters: fmt3(input.measuredDailyAverageLiters),
    alreadyMeasuredPeriodLiters: fmt3(alreadyMeasured),
    remainingDaysInPeriod: remainingDays,
    measuredIntervals: input.measuredIntervals,
    measuredSpanDays: spanRounded,
    isEstimated: true,
    label: 'Perkiraan Bulan Ini',
    coverageNote: `Perkiraan dihitung dari ${fmtIdNumber(spanRounded, 1)} hari catatan (${input.measuredIntervals} catatan berkala) dengan rata-rata ${fmtIdNumber(input.measuredDailyAverageLiters, 1)} L/hari.`,
  };
}
