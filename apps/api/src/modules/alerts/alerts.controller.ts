import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { buildPaginationMeta, parsePagination } from '../../common/pagination/pagination.util.js';
import { assertUuid, parseSchema } from '../../common/validation/zod.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';

const listAlertsQuerySchema = z.object({
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'DISMISSED']).optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  waterMeterId: z.string().uuid().optional(),
  page: z.unknown().optional(),
  pageSize: z.unknown().optional(),
});

const updateAlertSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'DISMISSED']),
  note: z.string().trim().max(300).optional(),
});

@Controller('households/:householdId')
@UseGuards(AuthGuard)
export class AlertsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get('anomalies/baselines')
  async listAnomalyBaselines(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const baselines = await this.intelligence.computeMeterBaselines(tx, membership.householdId);
        return {
          householdId: membership.householdId,
          thresholds: this.intelligence.getAnomalyConfig(),
          baselines,
        };
      },
    );
  }

  @Get('alerts')
  async listAlerts(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(listAlertsQuerySchema, query);
    const { page, pageSize, skip, take } = parsePagination(query);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const where = {
          householdId: membership.householdId,
          ...(parsed.status ? { status: parsed.status } : {}),
          ...(parsed.severity ? { severity: parsed.severity } : {}),
          ...(parsed.waterMeterId ? { waterMeterId: parsed.waterMeterId } : {}),
        };

        const [totalItems, alerts, meterBaselines] = await Promise.all([
          tx.alert.count({ where }),
          tx.alert.findMany({
            where,
            orderBy: [{ triggeredAt: 'desc' }, { createdAt: 'desc' }],
            skip,
            take,
            select: {
              id: true,
              householdId: true,
              waterMeterId: true,
              severity: true,
              status: true,
              title: true,
              message: true,
              evidenceSnapshot: true,
              triggeredAt: true,
              acknowledgedByUserId: true,
              acknowledgedAt: true,
              createdAt: true,
              waterMeter: {
                select: { name: true, contributesToHouseholdTotal: true },
              },
            },
          }),
          this.intelligence.computeMeterBaselines(tx, membership.householdId),
        ]);

        return {
          alerts: alerts.map((a) => ({
            id: a.id,
            householdId: a.householdId,
            waterMeterId: a.waterMeterId,
            meterName: a.waterMeter.name,
            contributesToHouseholdTotal: a.waterMeter.contributesToHouseholdTotal,
            severity: a.severity,
            status: a.status,
            title: a.title,
            statusLabel: 'Pemakaian tidak biasa (kemungkinan anomali)',
            message: a.message,
            evidenceSnapshot: a.evidenceSnapshot,
            triggeredAt: a.triggeredAt.toISOString(),
            acknowledgedByUserId: a.acknowledgedByUserId,
            acknowledgedAt: a.acknowledgedAt ? a.acknowledgedAt.toISOString() : null,
            createdAt: a.createdAt.toISOString(),
          })),
          meterBaselines,
          pagination: buildPaginationMeta(page, pageSize, totalItems),
        };
      },
    );
  }

  @Patch('alerts/:alertId')
  async updateAlertStatus(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('alertId') alertId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validAlertId = assertUuid(alertId, 'alertId');
    const input = parseSchema(updateAlertSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const existing = await tx.alert.findFirst({
          where: { id: validAlertId, householdId: membership.householdId },
          select: { id: true, status: true, waterMeterId: true },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Alert not found' });
        }

        const updated = await tx.alert.update({
          where: { id: existing.id },
          data: {
            status: input.status,
            acknowledgedByUserId: user.userId,
            acknowledgedAt: new Date(),
          },
          select: {
            id: true,
            householdId: true,
            waterMeterId: true,
            severity: true,
            status: true,
            title: true,
            message: true,
            evidenceSnapshot: true,
            triggeredAt: true,
            acknowledgedByUserId: true,
            acknowledgedAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'ALERT_STATUS_UPDATED',
          entityType: 'alert',
          entityId: updated.id,
          requestId,
          metadata: {
            previousStatus: existing.status,
            newStatus: updated.status,
            ...(input.note ? { note: input.note } : {}),
          },
        });

        return { alert: updated };
      },
    );
  }
}
