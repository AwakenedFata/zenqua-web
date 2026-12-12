import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type Logger } from 'pino';
import { APP_LOGGER } from '../../common/logging/logger.js';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import {
  type AnomalyConfig,
  type AnomalyEvidenceSnapshot,
  evaluateMeterAnomaly,
  type MeterAnomalyEvaluation,
} from './engines/anomaly.engine.js';
import {
  buildHouseholdAnalytics,
  type GoalInput,
  type HouseholdAnalyticsResult,
  type MeterInput,
  type ReadingInput,
} from './engines/consumption.engine.js';
import { computeHouseholdForecast, type ForecastResult } from './engines/forecast.engine.js';
import {
  buildRuleBasedRecommendations,
  type OpenAlertFact,
} from './engines/recommendations.engine.js';
import {
  addDaysToDateString,
  formatDateInTimeZone,
  resolvePeriodWindow,
  type SupportedPeriod,
  zonedDayBoundsUtc,
} from './engines/timezone.util.js';

const RECOMMENDATION_TTL_MS = 6 * 60 * 60_000; // 6 hours explicit TTL cache

export interface HouseholdIntelligenceSnapshot {
  household: {
    id: string;
    name: string;
    timezone: string;
  };
  analytics: HouseholdAnalyticsResult;
  forecast: ForecastResult;
  meterBaselines: MeterAnomalyEvaluation[];
}

export interface PersistedAlertSummary {
  id: string;
  waterMeterId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'DISMISSED';
  title: string;
  message: string;
  evidenceSnapshot: unknown;
  triggeredAt: Date;
}

@Injectable()
export class WaterIntelligenceService {
  constructor(
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  getAnomalyConfig(): AnomalyConfig {
    return {
      requiredBaselineIntervals: this.config.anomalyRequiredBaselineIntervals,
      maxBaselineWindowIntervals: 30,
      relativeMultiplier: this.config.anomalyRelativeMultiplier,
      minAbsoluteDeltaLpd: this.config.anomalyMinAbsoluteDeltaLpd,
    };
  }

  private async loadHouseholdContext(
    tx: Prisma.TransactionClient,
    household: { id: string; name: string; timezone: string },
    lookbackCutoffUtc: Date,
  ) {
    const [meters, readings, goals] = await Promise.all([
      tx.waterMeter.findMany({
        where: { householdId: household.id },
        orderBy: [{ contributesToHouseholdTotal: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          locationLabel: true,
          sourceUnit: true,
          contributesToHouseholdTotal: true,
          isActive: true,
        },
      }),
      tx.meterReading.findMany({
        where: {
          householdId: household.id,
          recordedAt: { gte: lookbackCutoffUtc },
        },
        orderBy: { recordedAt: 'asc' },
        take: 10_000,
        select: {
          id: true,
          waterMeterId: true,
          recordedAt: true,
          rawValue: true,
          rawUnit: true,
          canonicalLiters: true,
          qualityStatus: true,
        },
      }),
      tx.consumptionGoal.findMany({
        where: { householdId: household.id },
        orderBy: { effectiveFrom: 'desc' },
        select: {
          effectiveFrom: true,
          targetLitersPerDay: true,
        },
      }),
    ]);

    const meterInputs: MeterInput[] = meters;
    const readingInputs: ReadingInput[] = readings.map((r) => ({
      id: r.id,
      waterMeterId: r.waterMeterId,
      recordedAt: r.recordedAt,
      rawValue: r.rawValue.toFixed(3),
      rawUnit: r.rawUnit,
      canonicalLiters: r.canonicalLiters.toFixed(3),
      qualityStatus: r.qualityStatus,
    }));
    const goalInputs: GoalInput[] = goals.map((g) => ({
      effectiveFrom: g.effectiveFrom.toISOString().slice(0, 10),
      targetLitersPerDay: g.targetLitersPerDay.toFixed(3),
    }));

    return { household, meterInputs, readingInputs, goalInputs };
  }

  /**
   * Lightweight per-meter anomaly baseline calculation for alerts/baselines endpoints
   * (avoids full household daily-series analytics, goals, and forecast recomputation).
   */
  async computeMeterBaselines(
    tx: Prisma.TransactionClient,
    householdId: string,
    now: Date = new Date(),
  ): Promise<MeterAnomalyEvaluation[]> {
    const meters = await tx.waterMeter.findMany({
      where: { householdId, isActive: true },
      orderBy: [{ contributesToHouseholdTotal: 'desc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        locationLabel: true,
        sourceUnit: true,
        contributesToHouseholdTotal: true,
        isActive: true,
      },
    });
    if (meters.length === 0) return [];

    // 180-day bounded window covers far more than the 30-interval median window
    const cutoffUtc = new Date(now.getTime() - 180 * 86_400_000);
    const readings = await tx.meterReading.findMany({
      where: {
        householdId,
        waterMeterId: { in: meters.map((m) => m.id) },
        recordedAt: { gte: cutoffUtc },
      },
      orderBy: { recordedAt: 'asc' },
      take: 4000,
      select: {
        id: true,
        waterMeterId: true,
        recordedAt: true,
        rawValue: true,
        rawUnit: true,
        canonicalLiters: true,
        qualityStatus: true,
      },
    });

    const readingsByMeter = new Map<string, ReadingInput[]>();
    for (const r of readings) {
      const list = readingsByMeter.get(r.waterMeterId) ?? [];
      list.push({
        id: r.id,
        waterMeterId: r.waterMeterId,
        recordedAt: r.recordedAt,
        rawValue: r.rawValue.toFixed(3),
        rawUnit: r.rawUnit,
        canonicalLiters: r.canonicalLiters.toFixed(3),
        qualityStatus: r.qualityStatus,
      });
      readingsByMeter.set(r.waterMeterId, list);
    }

    const anomalyCfg = this.getAnomalyConfig();
    return meters.map((meter) =>
      evaluateMeterAnomaly({
        householdId,
        meter,
        readings: readingsByMeter.get(meter.id) ?? [],
        config: anomalyCfg,
        evaluateLatestInterval: false,
      }),
    );
  }

  async computeHouseholdIntelligence(
    tx: Prisma.TransactionClient,
    householdId: string,
    options: {
      period?: SupportedPeriod;
      fromDate?: string;
      toDate?: string;
      filterWaterMeterId?: string;
      now?: Date;
    } = {},
  ): Promise<HouseholdIntelligenceSnapshot> {
    const now = options.now ?? new Date();
    const householdMeta = await tx.household.findFirst({
      where: { id: householdId },
      select: { id: true, name: true, timezone: true },
    });
    if (!householdMeta) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Household not found' });
    }

    const tz = householdMeta.timezone;
    let fromDate: string;
    let toDate: string;
    let remainingDaysInMonth = 0;

    if (options.fromDate && options.toDate) {
      fromDate = options.fromDate;
      toDate = options.toDate;
      const monthWin = resolvePeriodWindow('this_month', tz, now);
      remainingDaysInMonth = monthWin.remainingDays;
    } else {
      const win = resolvePeriodWindow(options.period ?? '14d', tz, now);
      fromDate = win.fromDate;
      toDate = win.toDate;
      const monthWin = resolvePeriodWindow('this_month', tz, now);
      remainingDaysInMonth =
        options.period === 'this_month' ? win.remainingDays : monthWin.remainingDays;
    }

    // Fetch with generous lookback (prior period + 120d buffer for per-meter baselines & sparse readings)
    const lookbackStartDate = addDaysToDateString(fromDate, -120);
    const lookbackCutoffUtc = zonedDayBoundsUtc(lookbackStartDate, tz).startUtc;

    const { household, meterInputs, readingInputs, goalInputs } = await this.loadHouseholdContext(
      tx,
      householdMeta,
      lookbackCutoffUtc,
    );

    const analytics = buildHouseholdAnalytics({
      timezone: household.timezone,
      fromDate,
      toDate,
      meters: meterInputs,
      readings: readingInputs,
      goals: goalInputs,
      filterWaterMeterId: options.filterWaterMeterId,
    });

    // Compute current-month forecast strictly across contributing meters (independent of anomaly 7-interval rule)
    const today = formatDateInTimeZone(now, household.timezone);
    const monthStart = `${today.slice(0, 7)}-01`;
    const monthElapsedAnalytics = buildHouseholdAnalytics({
      timezone: household.timezone,
      fromDate: monthStart,
      toDate: today,
      meters: meterInputs,
      readings: readingInputs,
      goals: goalInputs,
    });

    // Use rolling 30-day contributing window as lookback if current month is just starting,
    // while keeping alreadyMeasuredPeriodLiters exact for the active month
    const lookback30From = addDaysToDateString(today, -29);
    const lookbackAnalytics =
      monthElapsedAnalytics.measuredIntervalsInPeriod >= 3 &&
      monthElapsedAnalytics.measuredDaysInPeriod >= 7
        ? monthElapsedAnalytics
        : buildHouseholdAnalytics({
            timezone: household.timezone,
            fromDate: lookback30From,
            toDate: today,
            meters: meterInputs,
            readings: readingInputs,
            goals: goalInputs,
          });

    const forecast = computeHouseholdForecast({
      alreadyMeasuredPeriodLiters: Number(monthElapsedAnalytics.totalLiters),
      measuredDailyAverageLiters:
        lookbackAnalytics.dailyAverageLiters === null
          ? null
          : Number(lookbackAnalytics.dailyAverageLiters),
      remainingDaysInPeriod: remainingDaysInMonth,
      measuredIntervals: lookbackAnalytics.measuredIntervalsInPeriod,
      measuredSpanDays: lookbackAnalytics.measuredDaysInPeriod,
    });

    // Per-meter anomaly baseline readiness (across ALL active meters, main AND additional sub-meters)
    const readingsByMeter = new Map<string, ReadingInput[]>();
    for (const r of readingInputs) {
      const list = readingsByMeter.get(r.waterMeterId) ?? [];
      list.push(r);
      readingsByMeter.set(r.waterMeterId, list);
    }

    const anomalyCfg = this.getAnomalyConfig();
    const meterBaselines: MeterAnomalyEvaluation[] = meterInputs
      .filter((m) => m.isActive)
      .map((meter) =>
        evaluateMeterAnomaly({
          householdId: household.id,
          meter,
          readings: readingsByMeter.get(meter.id) ?? [],
          config: anomalyCfg,
          evaluateLatestInterval: false,
        }),
      );

    return {
      household,
      analytics,
      forecast,
      meterBaselines,
    };
  }

  /**
   * Runs per-meter anomaly evaluation inside the same reading-creation transaction.
   * Persists an immutable Alert + audit event if triggered (idempotent on endReadingId).
   */
  async evaluateAndPersistMeterAnomaly(
    tx: Prisma.TransactionClient,
    params: {
      householdId: string;
      meter: MeterInput;
      actorUserId: string;
      requestId: string;
    },
  ): Promise<{
    evaluation: MeterAnomalyEvaluation;
    createdAlert: PersistedAlertSummary | null;
  }> {
    // Bounded fetch: latest 60 readings on this single meter is more than enough for 30-interval baseline
    const recentDesc = await tx.meterReading.findMany({
      where: {
        householdId: params.householdId,
        waterMeterId: params.meter.id,
      },
      orderBy: { recordedAt: 'desc' },
      take: 60,
      select: {
        id: true,
        waterMeterId: true,
        recordedAt: true,
        rawValue: true,
        rawUnit: true,
        canonicalLiters: true,
        qualityStatus: true,
      },
    });

    const readingInputs: ReadingInput[] = recentDesc.reverse().map((r) => ({
      id: r.id,
      waterMeterId: r.waterMeterId,
      recordedAt: r.recordedAt,
      rawValue: r.rawValue.toFixed(3),
      rawUnit: r.rawUnit,
      canonicalLiters: r.canonicalLiters.toFixed(3),
      qualityStatus: r.qualityStatus,
    }));

    const evaluation = evaluateMeterAnomaly({
      householdId: params.householdId,
      meter: params.meter,
      readings: readingInputs,
      config: this.getAnomalyConfig(),
      evaluateLatestInterval: true,
    });

    let createdAlert: PersistedAlertSummary | null = null;
    if (evaluation.triggeredAnomaly) {
      const candidate = evaluation.triggeredAnomaly;
      const endReadingId = candidate.evidenceSnapshot.endReadingId;

      // Idempotency guard: avoid duplicate alerts for the same (waterMeterId, endReadingId)
      const recentAlerts = await tx.alert.findMany({
        where: {
          householdId: params.householdId,
          waterMeterId: params.meter.id,
        },
        orderBy: { triggeredAt: 'desc' },
        take: 15,
        select: { id: true, evidenceSnapshot: true },
      });

      const alreadyExists = recentAlerts.some((a) => {
        const snap = a.evidenceSnapshot as Record<string, unknown> | null;
        return snap && snap.endReadingId === endReadingId;
      });

      if (!alreadyExists) {
        createdAlert = await tx.alert.create({
          data: {
            householdId: params.householdId,
            waterMeterId: params.meter.id,
            severity: candidate.severity,
            status: 'OPEN',
            title: candidate.title,
            message: candidate.message,
            evidenceSnapshot: candidate.evidenceSnapshot as unknown as Prisma.InputJsonValue,
            triggeredAt: new Date(candidate.evidenceSnapshot.intervalEndAt),
          },
          select: {
            id: true,
            waterMeterId: true,
            severity: true,
            status: true,
            title: true,
            message: true,
            evidenceSnapshot: true,
            triggeredAt: true,
          },
        });

        this.logger.info(
          {
            event: 'anomaly_alert_triggered',
            entryPoint: 'http_api',
            requestId: params.requestId,
            waterMeterId: params.meter.id,
            alertId: createdAlert.id,
            severity: createdAlert.severity,
            actualRateLpd: candidate.evidenceSnapshot.actualRateLitersPerDay,
            baselineMedianLpd: candidate.evidenceSnapshot.baselineMedianLitersPerDay,
          },
          'Per-meter unusual usage alert created with immutable evidence snapshot',
        );

        await this.audit.record(tx, {
          householdId: params.householdId,
          actorUserId: params.actorUserId,
          action: 'ANOMALY_ALERT_CREATED',
          entityType: 'alert',
          entityId: createdAlert.id,
          requestId: params.requestId,
          metadata: {
            waterMeterId: params.meter.id,
            severity: createdAlert.severity,
            actualRateLitersPerDay: candidate.evidenceSnapshot.actualRateLitersPerDay,
            baselineMedianLitersPerDay: candidate.evidenceSnapshot.baselineMedianLitersPerDay,
            relativeRatio: candidate.evidenceSnapshot.relativeRatio,
          },
        });
      }
    }

    // Expire active cached recommendations (both RULES and AI_ENRICHED) so next read reflects new reading data
    await tx.recommendation.updateMany({
      where: {
        householdId: params.householdId,
        status: 'ACTIVE',
      },
      data: {
        expiresAt: new Date(),
      },
    });

    return { evaluation, createdAlert };
  }

  async getOrRefreshRuleRecommendations(
    tx: Prisma.TransactionClient,
    params: {
      householdId: string;
      statusFilter?: 'ACTIVE' | 'COMPLETED' | 'DISMISSED';
      forceRefresh?: boolean;
      precomputedIntel?: HouseholdIntelligenceSnapshot;
      actorUserId: string;
      requestId: string;
    },
  ) {
    const now = new Date();
    const statusFilter = params.statusFilter ?? 'ACTIVE';

    if (statusFilter !== 'ACTIVE' && !params.forceRefresh) {
      const archived = await tx.recommendation.findMany({
        where: {
          householdId: params.householdId,
          status: statusFilter,
        },
        orderBy: [{ updatedAt: 'desc' }],
        take: 20,
        select: {
          id: true,
          source: true,
          priority: true,
          title: true,
          summary: true,
          actionSteps: true,
          evidenceSnapshot: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return {
        recommendations: archived,
        cacheHit: true,
        sourceMode: 'RULES_ONLY' as const,
        sourceTag: 'Saran praktis (tanpa AI)',
      };
    }

    const readValidCached = () =>
      tx.recommendation.findMany({
        where: {
          householdId: params.householdId,
          status: 'ACTIVE',
          expiresAt: { gt: now },
        },
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
        take: 10,
        select: {
          id: true,
          source: true,
          priority: true,
          title: true,
          summary: true,
          actionSteps: true,
          evidenceSnapshot: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

    // Lock-free fast path on warm cache hit (eliminates cross-request advisory-lock serialization on GET /dashboard)
    if (!params.forceRefresh) {
      const fastCached = await readValidCached();
      if (fastCached.length > 0) {
        const hasAiEnriched = fastCached.some((r) => r.source === 'AI_ENRICHED');
        return {
          recommendations: fastCached,
          cacheHit: true,
          sourceMode: hasAiEnriched ? ('AI_ASSISTED' as const) : ('RULES_ONLY' as const),
          sourceTag: hasAiEnriched ? 'Disusun dengan Tirta AI' : 'Saran praktis (tanpa AI)',
        };
      }
    }

    // Double-checked advisory lock strictly on cold cache miss or explicit forceRefresh (K-1)
    const lockKey = `zenqua:recs:${params.householdId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    if (!params.forceRefresh) {
      const cached = await readValidCached();
      if (cached.length > 0) {
        const hasAiEnriched = cached.some((r) => r.source === 'AI_ENRICHED');
        return {
          recommendations: cached,
          cacheHit: true,
          sourceMode: hasAiEnriched ? ('AI_ASSISTED' as const) : ('RULES_ONLY' as const),
          sourceTag: hasAiEnriched ? 'Disusun dengan Tirta AI' : 'Saran praktis (tanpa AI)',
        };
      }
    }

    // Cache miss or explicit refresh -> reuse caller's 14d intelligence snapshot when supplied
    const intel =
      params.precomputedIntel ??
      (await this.computeHouseholdIntelligence(tx, params.householdId, {
        period: '14d',
        now,
      }));

    const openAlertsRaw = await tx.alert.findMany({
      where: {
        householdId: params.householdId,
        status: 'OPEN',
      },
      orderBy: [{ severity: 'desc' }, { triggeredAt: 'desc' }],
      take: 5,
      select: {
        id: true,
        severity: true,
        evidenceSnapshot: true,
        waterMeter: { select: { name: true } },
      },
    });

    const openAlerts: OpenAlertFact[] = openAlertsRaw.map((a) => {
      const snap = (a.evidenceSnapshot ?? {}) as Partial<AnomalyEvidenceSnapshot>;
      return {
        id: a.id,
        meterName: snap.meterName ?? a.waterMeter.name,
        actualRateLitersPerDay: Number(snap.actualRateLitersPerDay ?? 0),
        baselineMedianLitersPerDay: Number(snap.baselineMedianLitersPerDay ?? 0),
        severity: a.severity,
      };
    });

    const candidates = buildRuleBasedRecommendations({
      analytics: intel.analytics,
      meterBaselines: intel.meterBaselines,
      openAlerts,
    });

    // Replace stale ACTIVE recommendation snapshots (preserving COMPLETED/DISMISSED history)
    await tx.recommendation.deleteMany({
      where: {
        householdId: params.householdId,
        status: 'ACTIVE',
      },
    });

    const expiresAt = new Date(now.getTime() + RECOMMENDATION_TTL_MS);
    const created =
      candidates.length > 0
        ? await tx.recommendation.createManyAndReturn({
            data: candidates.map((c) => ({
              householdId: params.householdId,
              source: 'RULES' as const,
              priority: c.priority,
              title: c.title,
              summary: c.summary,
              actionSteps: c.actionSteps as unknown as Prisma.InputJsonValue,
              evidenceSnapshot: c.evidenceSnapshot as unknown as Prisma.InputJsonValue,
              status: 'ACTIVE' as const,
              expiresAt,
            })),
            select: {
              id: true,
              source: true,
              priority: true,
              title: true,
              summary: true,
              actionSteps: true,
              evidenceSnapshot: true,
              status: true,
              expiresAt: true,
              createdAt: true,
              updatedAt: true,
            },
          })
        : [];

    if (params.forceRefresh) {
      await this.audit.record(tx, {
        householdId: params.householdId,
        actorUserId: params.actorUserId,
        action: 'RECOMMENDATIONS_REFRESHED',
        entityType: 'recommendation',
        entityId: params.householdId,
        requestId: params.requestId,
        metadata: { count: created.length, source: 'RULES' },
      });
    }

    return {
      recommendations: created,
      cacheHit: false,
      sourceMode: 'RULES_ONLY' as const,
      sourceTag: 'Saran praktis (tanpa AI)',
    };
  }
}
