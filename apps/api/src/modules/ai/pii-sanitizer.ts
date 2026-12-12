import { type MeterAnomalyEvaluation } from '../intelligence/engines/anomaly.engine.js';
import { type HouseholdAnalyticsResult } from '../intelligence/engines/consumption.engine.js';
import { type ForecastResult } from '../intelligence/engines/forecast.engine.js';
import { type OpenAlertFact } from '../intelligence/engines/recommendations.engine.js';

/**
 * Strictly non-identifying, server-calculated household summary passed to Groq.
 * NEVER includes household name, member names, emails, street addresses, phone numbers,
 * meter custom location labels, user reading notes, UUIDs, tokens, or raw tables (AGENTS.md §9).
 */
export interface SanitizedAiHouseholdContext {
  periodLabel: string;
  timezoneShort: string;
  contributingMetersCount: number;
  excludedAdditionalMetersCount: number;
  totalLiters: string;
  dailyAverageLiters: string | null;
  measurementKind: string;
  measurementLabel: string;
  activeTargetLitersPerDay: string | null;
  targetStatus: string;
  forecastStatus: string;
  forecastLabel: string;
  projectedMonthlyLiters: string | null;
  metersReadiness: Array<{
    slot: string;
    role: 'Meteran Utama' | 'Meteran Tambahan';
    baselineStatus: string;
    validIntervalsCount: number;
    requiredIntervals: number;
    baselineMedianLitersPerDay: number | null;
  }>;
  openAlertsCount: number;
  openAlertsSummary: Array<{
    slot: string;
    severity: string;
    actualRateLitersPerDay: number;
    baselineMedianLitersPerDay: number;
  }>;
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+62|62|0)[\s-]?8[0-9]{1,3}[\s-]?[0-9]{3,4}[\s-]?[0-9]{3,5}\b/g;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;
const GROQ_KEY_RE = /\bgsk_[A-Za-z0-9]{20,}\b/g;

function timezoneToShort(iana: string): string {
  switch (iana) {
    case 'Asia/Makassar':
      return 'WITA';
    case 'Asia/Jayapura':
      return 'WIT';
    default:
      return 'WIB';
  }
}

export function buildSanitizedAiContext(params: {
  timezone: string;
  analytics: HouseholdAnalyticsResult;
  forecast: ForecastResult;
  meterBaselines: MeterAnomalyEvaluation[];
  openAlerts: OpenAlertFact[];
}): SanitizedAiHouseholdContext {
  const { analytics, forecast, meterBaselines, openAlerts } = params;

  const meterSlotByName = new Map<string, string>();
  const metersReadiness = meterBaselines.slice(0, 8).map((b, idx) => {
    const role: 'Meteran Utama' | 'Meteran Tambahan' = b.contributesToHouseholdTotal
      ? 'Meteran Utama'
      : 'Meteran Tambahan';
    const slot = `${role} #${idx + 1}`;
    meterSlotByName.set(b.meterName, slot);
    return {
      slot,
      role,
      baselineStatus: b.anomalyBaselineStatus,
      validIntervalsCount: b.validIntervalsCount,
      requiredIntervals: b.requiredIntervals,
      baselineMedianLitersPerDay: b.baselineMedianLitersPerDay,
    };
  });

  const openAlertsSummary = openAlerts.slice(0, 5).map((a, idx) => ({
    slot: meterSlotByName.get(a.meterName) ?? `Meteran #${idx + 1}`,
    severity: a.severity,
    actualRateLitersPerDay: Math.round(a.actualRateLitersPerDay),
    baselineMedianLitersPerDay: Math.round(a.baselineMedianLitersPerDay),
  }));

  return {
    periodLabel: `${analytics.periodDays} hari terakhir`,
    timezoneShort: timezoneToShort(params.timezone),
    contributingMetersCount: analytics.contributingMetersCount,
    excludedAdditionalMetersCount: analytics.excludedSubMetersCount,
    totalLiters: analytics.totalLiters,
    dailyAverageLiters: analytics.dailyAverageLiters,
    measurementKind: analytics.dataMeasurementKind,
    measurementLabel: analytics.dataMeasurementLabel ?? 'Belum ada data',
    activeTargetLitersPerDay: analytics.activeTargetLitersPerDay,
    targetStatus: analytics.targetStatus,
    forecastStatus: forecast.forecastSufficiencyStatus,
    forecastLabel: forecast.label,
    projectedMonthlyLiters: forecast.projectedTotalLiters,
    metersReadiness,
    openAlertsCount: openAlerts.length,
    openAlertsSummary,
  };
}

/**
 * Redacts accidental personal contact details or credentials from user chat input
 * before forwarding to external Groq inference.
 */
export function scrubUserMessageForPii(rawText: string, maxChars: number): string {
  return rawText
    .replace(JWT_RE, '[token-disamarkan]')
    .replace(GROQ_KEY_RE, '[kunci-disamarkan]')
    .replace(EMAIL_RE, '[email-disamarkan]')
    .replace(PHONE_RE, '[nomor-disamarkan]')
    .trim()
    .slice(0, maxChars);
}
