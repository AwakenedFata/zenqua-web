import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Query,
  Req,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { type FastifyReply, type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { assertUuid, isoDateSchema, parseSchema } from '../../common/validation/zod.js';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { EndpointRateLimitService } from '../intelligence/endpoint-rate-limit.service.js';
import {
  computeMeterIntervals,
  type ReadingInput,
} from '../intelligence/engines/consumption.engine.js';
import { buildSafeCsv } from '../intelligence/engines/csv.util.js';
import {
  addDaysToDateString,
  daysBetweenInclusive,
  resolvePeriodWindow,
  zonedDayBoundsUtc,
} from '../intelligence/engines/timezone.util.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';

const reportRangeSchema = z.object({
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  waterMeterId: z.string().uuid().optional(),
});

@Controller('households/:householdId/reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
    @Inject(EndpointRateLimitService) private readonly rateLimit: EndpointRateLimitService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  private validateRange(from?: string, to?: string, maxDays = 365): { from?: string; to?: string } {
    if ((from && !to) || (!from && to)) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Both from and to dates (YYYY-MM-DD) must be supplied together',
      });
    }
    if (from && to) {
      if (from > to) {
        throw new UnprocessableEntityException({
          code: 'VALIDATION_ERROR',
          message: 'from date must be on or before to date',
        });
      }
      if (daysBetweenInclusive(from, to) > maxDays) {
        throw new UnprocessableEntityException({
          code: 'DATE_RANGE_TOO_LARGE',
          message: `Report date range cannot exceed ${maxDays} days`,
        });
      }
    }
    return { from, to };
  }

  @Get('summary')
  async getReportSummary(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(reportRangeSchema, query);
    const range = this.validateRange(parsed.from, parsed.to, 365);
    const requestId = String(req.id);
    const now = new Date();

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const intel = await this.intelligence.computeHouseholdIntelligence(
          tx,
          membership.householdId,
          {
            period: range.from ? undefined : 'this_month',
            fromDate: range.from,
            toDate: range.to,
            now,
          },
        );

        const tz = intel.household.timezone;
        const fromUtc = zonedDayBoundsUtc(intel.analytics.fromDate, tz).startUtc;
        const toUtc = zonedDayBoundsUtc(intel.analytics.toDate, tz).endUtc;

        const periodAlerts = await tx.alert.findMany({
          where: {
            householdId: membership.householdId,
            triggeredAt: { gte: fromUtc, lt: toUtc },
          },
          orderBy: { triggeredAt: 'desc' },
          take: 50,
          select: {
            id: true,
            waterMeterId: true,
            severity: true,
            status: true,
            title: true,
            message: true,
            triggeredAt: true,
            waterMeter: { select: { name: true } },
          },
        });

        return {
          reportTitle: 'Laporan Pemakaian Air',
          generatedAt: now.toISOString(),
          household: intel.household,
          period: {
            fromDate: intel.analytics.fromDate,
            toDate: intel.analytics.toDate,
            periodDays: intel.analytics.periodDays,
          },
          transparencyNotice:
            'Angka bertanda Perkiraan Harian adalah rata-rata dari beberapa hari catatan, bukan hasil alat pengukur otomatis harian.',
          csvExportAvailable: this.config.csvExportEnabled,
          summary: {
            contributingMetersCount: intel.analytics.contributingMetersCount,
            excludedSubMetersCount: intel.analytics.excludedSubMetersCount,
            totalLiters: intel.analytics.totalLiters,
            dailyAverageLiters: intel.analytics.dailyAverageLiters,
            dataMeasurementKind: intel.analytics.dataMeasurementKind,
            dataMeasurementLabel: intel.analytics.dataMeasurementLabel,
            activeTargetLitersPerDay: intel.analytics.activeTargetLitersPerDay,
            periodTargetLiters: intel.analytics.periodTargetLiters,
            targetVarianceLiters: intel.analytics.targetVarianceLiters,
            targetStatus: intel.analytics.targetStatus,
            priorPeriodComparison: intel.analytics.priorPeriodComparison,
          },
          forecast: intel.forecast,
          perMeterBreakdown: intel.analytics.perMeterBreakdown,
          meterBaselines: intel.meterBaselines,
          dailySeries: intel.analytics.series,
          alertsSummary: {
            totalInPeriod: periodAlerts.length,
            openCount: periodAlerts.filter((a) => a.status === 'OPEN').length,
            items: periodAlerts.map((a) => ({
              id: a.id,
              waterMeterId: a.waterMeterId,
              meterName: a.waterMeter.name,
              severity: a.severity,
              status: a.status,
              title: a.title,
              statusLabel: 'Pemakaian tidak biasa (kemungkinan anomali)',
              message: a.message,
              triggeredAt: a.triggeredAt.toISOString(),
            })),
          },
        };
      },
    );
  }

  /**
   * Conditional security-gated CSV export (DEC-012):
   * - Household RBAC + FORCE-RLS via TenantDbService
   * - Per-user sliding-window rate limit (429 + Retry-After)
   * - Bounded date range & bounded row cap
   * - Spreadsheet formula-injection neutralization (=, +, -, @, \t, \r)
   * - Audit log entry inside the same transaction
   */
  @Get('export.csv')
  async exportCsv(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    if (!this.config.csvExportEnabled) {
      throw new ForbiddenException({
        code: 'CSV_EXPORT_DISABLED',
        message: 'CSV export is disabled in this environment',
      });
    }

    this.rateLimit.assertWithinLimit(
      `reports:csv:${user.userId}`,
      this.config.csvExportRateLimitPerMin,
      60_000,
    );

    const parsed = parseSchema(reportRangeSchema, query);
    const range = this.validateRange(parsed.from, parsed.to, this.config.csvExportMaxDays);
    const filterMeterId = parsed.waterMeterId
      ? assertUuid(parsed.waterMeterId, 'waterMeterId')
      : undefined;
    const requestId = String(req.id);

    const exportPayload = await this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const household = await tx.household.findFirst({
          where: { id: membership.householdId },
          select: { id: true, timezone: true },
        });
        if (!household) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Household not found' });
        }

        if (filterMeterId) {
          const meterExists = await tx.waterMeter.findFirst({
            where: { id: filterMeterId, householdId: membership.householdId },
            select: { id: true },
          });
          if (!meterExists) {
            throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
          }
        }

        const defaultWin = resolvePeriodWindow('this_month', household.timezone);
        const fromDate = range.from ?? defaultWin.fromDate;
        const toDate = range.to ?? defaultWin.toDate;
        const fromUtc = zonedDayBoundsUtc(fromDate, household.timezone).startUtc;
        const toUtc = zonedDayBoundsUtc(toDate, household.timezone).endUtc;
        // Include 35-day prior buffer solely to calculate interval delta for the first reading in range
        const lookbackUtc = zonedDayBoundsUtc(
          addDaysToDateString(fromDate, -35),
          household.timezone,
        ).startUtc;

        const [meters, readings] = await Promise.all([
          tx.waterMeter.findMany({
            where: {
              householdId: membership.householdId,
              ...(filterMeterId ? { id: filterMeterId } : {}),
            },
            select: {
              id: true,
              name: true,
              contributesToHouseholdTotal: true,
            },
          }),
          tx.meterReading.findMany({
            where: {
              householdId: membership.householdId,
              ...(filterMeterId ? { waterMeterId: filterMeterId } : {}),
              recordedAt: { gte: lookbackUtc, lt: toUtc },
            },
            orderBy: { recordedAt: 'asc' },
            take: this.config.csvExportMaxRows + 200,
            select: {
              id: true,
              waterMeterId: true,
              recordedAt: true,
              rawValue: true,
              rawUnit: true,
              canonicalLiters: true,
              qualityStatus: true,
              notes: true,
            },
          }),
        ]);

        const meterMap = new Map(meters.map((m) => [m.id, m]));
        const intervalByEndReadingId = new Map<
          string,
          { deltaLiters: string; rateLpd: string; label: string }
        >();

        // Compute interval deltas per meter so each reading row shows its verified delta & kind
        const byMeter = new Map<string, ReadingInput[]>();
        for (const r of readings) {
          const arr = byMeter.get(r.waterMeterId) ?? [];
          arr.push({
            id: r.id,
            waterMeterId: r.waterMeterId,
            recordedAt: r.recordedAt,
            rawValue: r.rawValue.toFixed(3),
            rawUnit: r.rawUnit,
            canonicalLiters: r.canonicalLiters.toFixed(3),
            qualityStatus: r.qualityStatus,
            notes: r.notes,
          });
          byMeter.set(r.waterMeterId, arr);
        }

        for (const meterReadings of byMeter.values()) {
          const intervalRes = computeMeterIntervals(meterReadings);
          for (const iv of intervalRes.allValidIntervals) {
            intervalByEndReadingId.set(iv.endReadingId, {
              deltaLiters: iv.deltaLiters,
              rateLpd: iv.rateLitersPerDayFormatted,
              label: iv.measurementLabel,
            });
          }
        }

        const inRangeReadings = readings.filter(
          (r) => r.recordedAt >= fromUtc && r.recordedAt < toUtc,
        );

        if (inRangeReadings.length > this.config.csvExportMaxRows) {
          throw new UnprocessableEntityException({
            code: 'CSV_ROW_LIMIT_EXCEEDED',
            message: `Export exceeds maximum allowed ${this.config.csvExportMaxRows} rows. Narrow your date range.`,
          });
        }

        const headers = [
          'tanggal_waktu',
          'nama_meteran',
          'jenis_meteran',
          'angka_tercatat',
          'satuan',
          'total_liter',
          'pemakaian_interval_liter',
          'rata_rata_harian_liter',
          'jenis_data',
          'status_catatan',
          'catatan',
        ];

        const rows = inRangeReadings.map((r) => {
          const meter = meterMap.get(r.waterMeterId);
          const iv = intervalByEndReadingId.get(r.id);
          return [
            r.recordedAt.toISOString(),
            meter?.name ?? r.waterMeterId,
            meter?.contributesToHouseholdTotal ? 'Meteran Utama' : 'Meteran Tambahan',
            r.rawValue.toFixed(3),
            r.rawUnit === 'CUBIC_METER' ? 'm3' : 'L',
            r.canonicalLiters.toFixed(3),
            iv?.deltaLiters ?? '',
            iv?.rateLpd ?? '',
            iv?.label ?? '',
            r.qualityStatus,
            r.notes ?? '',
          ];
        });

        const built = buildSafeCsv(headers, rows, this.config.csvExportMaxRows);

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'REPORT_CSV_EXPORTED',
          entityType: 'report',
          entityId: membership.householdId,
          requestId,
          metadata: {
            fromDate,
            toDate,
            rowCount: built.rowCount,
            ...(filterMeterId ? { waterMeterId: filterMeterId } : {}),
          },
        });

        return {
          filename: `zenqua-laporan-${fromDate}-${toDate}.csv`,
          csv: built.csv,
        };
      },
    );

    reply
      .header('content-type', 'text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${exportPayload.filename}"`)
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'no-store')
      .send(exportPayload.csv);
  }
}
