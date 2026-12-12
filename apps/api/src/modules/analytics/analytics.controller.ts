import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Query,
  Req,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { assertUuid, isoDateSchema, parseSchema } from '../../common/validation/zod.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import {
  daysBetweenInclusive,
  type SupportedPeriod,
} from '../intelligence/engines/timezone.util.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';

const dashboardQuerySchema = z.object({
  period: z.enum(['7d', '14d', '30d', 'this_month']).default('14d'),
});

const analyticsQuerySchema = z.object({
  period: z.enum(['7d', '14d', '30d', 'this_month', 'last_month']).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  waterMeterId: z.string().uuid().optional(),
});

@Controller('households/:householdId')
@UseGuards(AuthGuard)
export class AnalyticsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
  ) {}

  @Get('dashboard')
  async getDashboard(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(dashboardQuerySchema, query);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const intel = await this.intelligence.computeHouseholdIntelligence(
          tx,
          membership.householdId,
          { period: parsed.period },
        );

        const [openAlertsCount, latestOpenAlert, recResult] = await Promise.all([
          tx.alert.count({
            where: { householdId: membership.householdId, status: 'OPEN' },
          }),
          tx.alert.findFirst({
            where: { householdId: membership.householdId, status: 'OPEN' },
            orderBy: [{ severity: 'desc' }, { triggeredAt: 'desc' }],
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
          }),
          this.intelligence.getOrRefreshRuleRecommendations(tx, {
            householdId: membership.householdId,
            statusFilter: 'ACTIVE',
            precomputedIntel: parsed.period === '14d' ? intel : undefined,
            actorUserId: user.userId,
            requestId,
          }),
        ]);

        return {
          household: intel.household,
          period: parsed.period,
          analytics: intel.analytics,
          forecast: intel.forecast,
          meterBaselines: intel.meterBaselines,
          openAlertsSummary: {
            openCount: openAlertsCount,
            latestAlert: latestOpenAlert
              ? {
                  id: latestOpenAlert.id,
                  waterMeterId: latestOpenAlert.waterMeterId,
                  meterName: latestOpenAlert.waterMeter.name,
                  severity: latestOpenAlert.severity,
                  status: latestOpenAlert.status,
                  title: latestOpenAlert.title,
                  message: latestOpenAlert.message,
                  triggeredAt: latestOpenAlert.triggeredAt.toISOString(),
                }
              : null,
          },
          topRecommendations: recResult.recommendations.slice(0, 2),
          recommendationsCacheHit: recResult.cacheHit,
          recommendationsSourceMode: recResult.sourceMode,
        };
      },
    );
  }

  @Get('analytics')
  async getAnalytics(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(analyticsQuerySchema, query);
    const requestId = String(req.id);

    if ((parsed.from && !parsed.to) || (!parsed.from && parsed.to)) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Both from and to dates (YYYY-MM-DD) must be supplied together',
      });
    }

    if (parsed.from && parsed.to) {
      if (parsed.from > parsed.to) {
        throw new UnprocessableEntityException({
          code: 'VALIDATION_ERROR',
          message: 'from date must be on or before to date',
        });
      }
      if (daysBetweenInclusive(parsed.from, parsed.to) > 365) {
        throw new UnprocessableEntityException({
          code: 'DATE_RANGE_TOO_LARGE',
          message: 'Custom analytics date range cannot exceed 365 days',
        });
      }
    }

    const filterMeterId = parsed.waterMeterId
      ? assertUuid(parsed.waterMeterId, 'waterMeterId')
      : undefined;

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        if (filterMeterId) {
          const exists = await tx.waterMeter.findFirst({
            where: { id: filterMeterId, householdId: membership.householdId },
            select: { id: true },
          });
          if (!exists) {
            throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
          }
        }

        const intel = await this.intelligence.computeHouseholdIntelligence(
          tx,
          membership.householdId,
          {
            period: (parsed.period ?? '30d') as SupportedPeriod,
            fromDate: parsed.from,
            toDate: parsed.to,
            filterWaterMeterId: filterMeterId,
          },
        );

        return {
          household: intel.household,
          scope: filterMeterId ? 'SINGLE_METER' : 'HOUSEHOLD_CONTRIBUTING',
          filterWaterMeterId: filterMeterId ?? null,
          analytics: intel.analytics,
          forecast: intel.forecast,
          meterBaselines: intel.meterBaselines,
        };
      },
    );
  }
}
