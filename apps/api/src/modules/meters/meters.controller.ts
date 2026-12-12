import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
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

const createMeterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  locationLabel: z.string().trim().max(120).optional().nullable(),
  sourceUnit: z.enum(['LITER', 'CUBIC_METER']).default('CUBIC_METER'),
  contributesToHouseholdTotal: z.boolean().default(true),
});

const updateMeterSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    locationLabel: z.string().trim().max(120).optional().nullable(),
    sourceUnit: z.enum(['LITER', 'CUBIC_METER']).optional(),
    contributesToHouseholdTotal: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.locationLabel !== undefined ||
      d.sourceUnit !== undefined ||
      d.contributesToHouseholdTotal !== undefined,
    { message: 'At least one meter field must be provided' },
  );

const updateMeterStatusSchema = z.object({
  isActive: z.boolean(),
});

@Controller('households/:householdId/meters')
@UseGuards(AuthGuard)
export class MetersController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get()
  async listMeters(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const pagination = parsePagination(query);
    const activeOnly = query.activeOnly === 'true';

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const where = {
          householdId: membership.householdId,
          ...(activeOnly ? { isActive: true } : {}),
        };

        const [meters, totalItems] = await Promise.all([
          tx.waterMeter.findMany({
            where,
            orderBy: { createdAt: 'asc' },
            skip: pagination.skip,
            take: pagination.take,
            select: {
              id: true,
              householdId: true,
              name: true,
              locationLabel: true,
              sourceUnit: true,
              sourceType: true,
              contributesToHouseholdTotal: true,
              isActive: true,
              createdAt: true,
              updatedAt: true,
              _count: { select: { readings: true } },
            },
          }),
          tx.waterMeter.count({ where }),
        ]);

        return {
          data: meters.map(({ _count, ...meter }) => ({
            ...meter,
            readingsCount: _count.readings,
          })),
          pagination: buildPaginationMeta(pagination.page, pagination.pageSize, totalItems),
        };
      },
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createMeter(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const input = parseSchema(createMeterSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const meter = await tx.waterMeter.create({
          data: {
            householdId: membership.householdId,
            name: input.name,
            locationLabel: input.locationLabel ?? null,
            sourceUnit: input.sourceUnit,
            sourceType: 'MANUAL',
            contributesToHouseholdTotal: input.contributesToHouseholdTotal,
            isActive: true,
          },
          select: {
            id: true,
            householdId: true,
            name: true,
            locationLabel: true,
            sourceUnit: true,
            sourceType: true,
            contributesToHouseholdTotal: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'METER_CREATED',
          entityType: 'water_meter',
          entityId: meter.id,
          requestId,
          metadata: {
            name: meter.name,
            sourceUnit: meter.sourceUnit,
            contributesToHouseholdTotal: meter.contributesToHouseholdTotal,
          },
        });

        return { meter };
      },
    );
  }

  @Get(':meterId')
  async getMeter(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('meterId') meterId: string,
    @Req() req: FastifyRequest,
  ) {
    const validMeterId = assertUuid(meterId, 'meterId');

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const meter = await tx.waterMeter.findFirst({
          where: { id: validMeterId, householdId: membership.householdId },
          select: {
            id: true,
            householdId: true,
            name: true,
            locationLabel: true,
            sourceUnit: true,
            sourceType: true,
            contributesToHouseholdTotal: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
            _count: { select: { readings: true } },
            readings: {
              orderBy: { recordedAt: 'desc' },
              take: 1,
              select: {
                id: true,
                recordedAt: true,
                rawValue: true,
                rawUnit: true,
                canonicalLiters: true,
                qualityStatus: true,
              },
            },
          },
        });

        if (!meter) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
        }

        const { _count, readings, ...rest } = meter;
        const latest = readings[0] ?? null;

        return {
          meter: {
            ...rest,
            readingsCount: _count.readings,
            latestReading: latest
              ? {
                  ...latest,
                  rawValue: latest.rawValue.toFixed(3),
                  canonicalLiters: latest.canonicalLiters.toFixed(3),
                }
              : null,
          },
        };
      },
    );
  }

  @Patch(':meterId')
  async updateMeter(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('meterId') meterId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validMeterId = assertUuid(meterId, 'meterId');
    const input = parseSchema(updateMeterSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const existing = await tx.waterMeter.findFirst({
          where: { id: validMeterId, householdId: membership.householdId },
          include: { _count: { select: { readings: true } } },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
        }

        if (
          input.sourceUnit !== undefined &&
          input.sourceUnit !== existing.sourceUnit &&
          existing._count.readings > 0
        ) {
          throw new ConflictException({
            code: 'METER_UNIT_LOCKED',
            message: 'Meter source unit cannot be changed after readings have been recorded',
          });
        }

        const meter = await tx.waterMeter.update({
          where: { id: existing.id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.locationLabel !== undefined ? { locationLabel: input.locationLabel } : {}),
            ...(input.sourceUnit !== undefined ? { sourceUnit: input.sourceUnit } : {}),
            ...(input.contributesToHouseholdTotal !== undefined
              ? { contributesToHouseholdTotal: input.contributesToHouseholdTotal }
              : {}),
          },
          select: {
            id: true,
            householdId: true,
            name: true,
            locationLabel: true,
            sourceUnit: true,
            sourceType: true,
            contributesToHouseholdTotal: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'METER_UPDATED',
          entityType: 'water_meter',
          entityId: meter.id,
          requestId,
          metadata: {
            previousUnit: existing.sourceUnit,
            nextUnit: meter.sourceUnit,
            contributesToHouseholdTotal: meter.contributesToHouseholdTotal,
          },
        });

        return { meter };
      },
    );
  }

  @Patch(':meterId/status')
  async updateMeterStatus(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('meterId') meterId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validMeterId = assertUuid(meterId, 'meterId');
    const input = parseSchema(updateMeterStatusSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const existing = await tx.waterMeter.findFirst({
          where: { id: validMeterId, householdId: membership.householdId },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
        }

        const meter = await tx.waterMeter.update({
          where: { id: existing.id },
          data: { isActive: input.isActive },
          select: { id: true, name: true, isActive: true, updatedAt: true },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'METER_STATUS_UPDATED',
          entityType: 'water_meter',
          entityId: meter.id,
          requestId,
          metadata: { previousActive: existing.isActive, isActive: meter.isActive },
        });

        return { meter };
      },
    );
  }
}
