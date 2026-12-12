import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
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
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { type Logger } from 'pino';
import { z } from 'zod';
import { APP_LOGGER } from '../../common/logging/logger.js';
import { buildPaginationMeta, parsePagination } from '../../common/pagination/pagination.util.js';
import { assertUuid, parseSchema } from '../../common/validation/zod.js';
import { compareDecimalStrings, toCanonicalLiters } from '../../common/volume/volume.util.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';

const FUTURE_SKEW_MS = 5 * 60_000;

const createReadingSchema = z.object({
  recordedAt: z.string().datetime({ offset: true }),
  rawValue: z.union([z.string(), z.number()]),
  rawUnit: z.enum(['LITER', 'CUBIC_METER']),
  notes: z.string().trim().max(500).optional().nullable(),
  confirmReset: z.boolean().default(false),
  resetReason: z.string().trim().min(3).max(240).optional(),
});

const updateReadingSchema = z
  .object({
    rawValue: z.union([z.string(), z.number()]).optional(),
    notes: z.string().trim().max(500).optional().nullable(),
    correctionReason: z.string().trim().min(3).max(240).optional(),
  })
  .refine((d) => d.rawValue !== undefined || d.notes !== undefined, {
    message: 'At least one field (rawValue or notes) must be provided',
  });

function serializeReading<
  T extends {
    rawValue: { toFixed(dp: number): string };
    canonicalLiters: { toFixed(dp: number): string };
  },
>(reading: T) {
  return {
    ...reading,
    rawValue: reading.rawValue.toFixed(3),
    canonicalLiters: reading.canonicalLiters.toFixed(3),
  };
}

@Controller('households/:householdId')
@UseGuards(AuthGuard)
export class ReadingsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  @Post('meters/:meterId/readings')
  @HttpCode(HttpStatus.CREATED)
  async createReading(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('meterId') meterId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validMeterId = assertUuid(meterId, 'meterId');
    const input = parseSchema(createReadingSchema, body);
    const recordedAt = new Date(input.recordedAt);
    const requestId = String(req.id);

    if (recordedAt.getTime() > Date.now() + FUTURE_SKEW_MS) {
      throw new UnprocessableEntityException({
        code: 'FUTURE_TIMESTAMP_FORBIDDEN',
        message: 'Reading timestamp cannot be in the future',
      });
    }

    const converted = toCanonicalLiters(input.rawValue, input.rawUnit, 'rawValue');

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const meter = await tx.waterMeter.findFirst({
          where: { id: validMeterId, householdId: membership.householdId },
        });
        if (!meter) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Water meter not found' });
        }
        if (!meter.isActive) {
          throw new ConflictException({
            code: 'METER_INACTIVE',
            message: 'Cannot add readings to an inactive water meter',
          });
        }
        if (meter.sourceUnit !== input.rawUnit) {
          throw new UnprocessableEntityException({
            code: 'UNIT_MISMATCH',
            message: `Reading unit must match meter unit (${meter.sourceUnit})`,
          });
        }

        const duplicate = await tx.meterReading.findFirst({
          where: { waterMeterId: meter.id, recordedAt },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException({
            code: 'DUPLICATE_READING_TIMESTAMP',
            message: 'A reading already exists for this water meter at the exact same timestamp',
          });
        }

        const prior = await tx.meterReading.findFirst({
          where: {
            waterMeterId: meter.id,
            recordedAt: { lt: recordedAt },
          },
          orderBy: { recordedAt: 'desc' },
          select: {
            id: true,
            recordedAt: true,
            canonicalLiters: true,
            rawValue: true,
            rawUnit: true,
          },
        });

        let qualityStatus: 'VALID' | 'METER_REPLACED' = 'VALID';

        if (
          prior &&
          compareDecimalStrings(converted.canonicalLiters, prior.canonicalLiters.toFixed(3)) < 0
        ) {
          if (!input.confirmReset) {
            throw new UnprocessableEntityException({
              code: 'RESET_CONFIRMATION_REQUIRED',
              message:
                'Reading value is lower than the prior cumulative reading. Confirm a meter reset or replacement explicitly.',
              details: [
                {
                  field: 'confirmReset',
                  message: `Prior reading was ${prior.rawValue.toFixed(3)} ${prior.rawUnit} (${prior.canonicalLiters.toFixed(3)} L) on ${prior.recordedAt.toISOString()}`,
                },
              ],
            });
          }
          if (!input.resetReason) {
            throw new UnprocessableEntityException({
              code: 'VALIDATION_ERROR',
              message: 'Request validation failed',
              details: [
                {
                  field: 'resetReason',
                  message: 'resetReason is required when confirmReset is true',
                },
              ],
            });
          }
          qualityStatus = 'METER_REPLACED';
        }

        const reading = await tx.meterReading.create({
          data: {
            householdId: membership.householdId,
            waterMeterId: meter.id,
            recordedAt,
            rawValue: converted.rawValue,
            rawUnit: converted.rawUnit,
            canonicalLiters: converted.canonicalLiters,
            source: 'MANUAL',
            qualityStatus,
            notes: input.notes ?? null,
            recordedByUserId: user.userId,
          },
          select: {
            id: true,
            householdId: true,
            waterMeterId: true,
            recordedAt: true,
            rawValue: true,
            rawUnit: true,
            canonicalLiters: true,
            source: true,
            qualityStatus: true,
            notes: true,
            recordedByUserId: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        if (qualityStatus === 'METER_REPLACED') {
          this.logger.info(
            {
              event: 'meter_reading_reset_confirmed',
              entryPoint: 'http_api',
              requestId,
              waterMeterId: meter.id,
              readingId: reading.id,
            },
            'Confirmed meter reset/replacement recorded',
          );
        }

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action:
            qualityStatus === 'METER_REPLACED'
              ? 'METER_READING_RESET_CONFIRMED'
              : 'METER_READING_CREATED',
          entityType: 'meter_reading',
          entityId: reading.id,
          requestId,
          metadata: {
            waterMeterId: meter.id,
            rawValue: converted.rawValue,
            rawUnit: converted.rawUnit,
            canonicalLiters: converted.canonicalLiters,
            qualityStatus,
            ...(input.resetReason ? { resetReason: input.resetReason } : {}),
          },
        });

        const { evaluation, createdAlert } = await this.intelligence.evaluateAndPersistMeterAnomaly(
          tx,
          {
            householdId: membership.householdId,
            meter: {
              id: meter.id,
              name: meter.name,
              locationLabel: meter.locationLabel,
              sourceUnit: meter.sourceUnit,
              contributesToHouseholdTotal: meter.contributesToHouseholdTotal,
              isActive: meter.isActive,
            },
            actorUserId: user.userId,
            requestId,
          },
        );

        return {
          reading: serializeReading(reading),
          anomalyEvaluation: {
            anomalyBaselineStatus: evaluation.anomalyBaselineStatus,
            validIntervalsCount: evaluation.validIntervalsCount,
            requiredIntervals: evaluation.requiredIntervals,
            label: evaluation.label,
            baselineMedianLitersPerDay: evaluation.baselineMedianLitersPerDay,
            latestIntervalRateLitersPerDay: evaluation.latestIntervalRateLitersPerDay,
          },
          triggeredAlert: createdAlert
            ? {
                id: createdAlert.id,
                severity: createdAlert.severity,
                status: createdAlert.status,
                title: createdAlert.title,
                statusLabel: 'Pemakaian tidak biasa (kemungkinan anomali)',
                message: createdAlert.message,
                evidenceSnapshot: createdAlert.evidenceSnapshot,
                triggeredAt: createdAlert.triggeredAt.toISOString(),
              }
            : null,
        };
      },
    );
  }

  @Get('readings')
  async listReadings(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const pagination = parsePagination(query);
    const waterMeterId =
      typeof query.waterMeterId === 'string' && query.waterMeterId.length > 0
        ? assertUuid(query.waterMeterId, 'waterMeterId')
        : undefined;
    const fromDate =
      typeof query.from === 'string' && query.from.length > 0 ? new Date(query.from) : undefined;
    const toDate =
      typeof query.to === 'string' && query.to.length > 0 ? new Date(query.to) : undefined;

    if (fromDate && Number.isNaN(fromDate.getTime())) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid from timestamp',
      });
    }
    if (toDate && Number.isNaN(toDate.getTime())) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid to timestamp',
      });
    }

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const where = {
          householdId: membership.householdId,
          ...(waterMeterId ? { waterMeterId } : {}),
          ...(fromDate || toDate
            ? {
                recordedAt: {
                  ...(fromDate ? { gte: fromDate } : {}),
                  ...(toDate ? { lte: toDate } : {}),
                },
              }
            : {}),
        };

        const [readings, totalItems] = await Promise.all([
          tx.meterReading.findMany({
            where,
            orderBy: { recordedAt: 'desc' },
            skip: pagination.skip,
            take: pagination.take,
            select: {
              id: true,
              householdId: true,
              waterMeterId: true,
              recordedAt: true,
              rawValue: true,
              rawUnit: true,
              canonicalLiters: true,
              source: true,
              qualityStatus: true,
              notes: true,
              recordedByUserId: true,
              createdAt: true,
              updatedAt: true,
            },
          }),
          tx.meterReading.count({ where }),
        ]);

        return {
          data: readings.map(serializeReading),
          pagination: buildPaginationMeta(pagination.page, pagination.pageSize, totalItems),
        };
      },
    );
  }

  @Patch('readings/:readingId')
  async updateReading(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('readingId') readingId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validReadingId = assertUuid(readingId, 'readingId');
    const input = parseSchema(updateReadingSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const existing = await tx.meterReading.findFirst({
          where: { id: validReadingId, householdId: membership.householdId },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Meter reading not found' });
        }
        if (membership.role !== 'OWNER' && existing.recordedByUserId !== user.userId) {
          throw new ForbiddenException({
            code: 'FORBIDDEN',
            message: 'Only an OWNER or the original recorder can edit this reading',
          });
        }

        const converted =
          input.rawValue !== undefined
            ? toCanonicalLiters(input.rawValue, existing.rawUnit, 'rawValue')
            : null;

        if (converted && existing.qualityStatus !== 'METER_REPLACED') {
          const prior = await tx.meterReading.findFirst({
            where: {
              waterMeterId: existing.waterMeterId,
              recordedAt: { lt: existing.recordedAt },
            },
            orderBy: { recordedAt: 'desc' },
            select: {
              recordedAt: true,
              rawValue: true,
              rawUnit: true,
              canonicalLiters: true,
            },
          });

          if (
            prior &&
            compareDecimalStrings(converted.canonicalLiters, prior.canonicalLiters.toFixed(3)) < 0
          ) {
            throw new UnprocessableEntityException({
              code: 'RESET_CONFIRMATION_REQUIRED',
              message:
                'Corrected reading value cannot be lower than the prior cumulative reading unless recorded as a confirmed meter reset.',
              details: [
                {
                  field: 'rawValue',
                  message: `Prior reading was ${prior.rawValue.toFixed(3)} ${prior.rawUnit} (${prior.canonicalLiters.toFixed(3)} L) on ${prior.recordedAt.toISOString()}`,
                },
              ],
            });
          }
        }

        const nextQualityStatus =
          existing.qualityStatus === 'METER_REPLACED' ? 'METER_REPLACED' : 'CORRECTED';

        const updated = await tx.meterReading.update({
          where: { id: existing.id },
          data: {
            ...(converted
              ? {
                  rawValue: converted.rawValue,
                  canonicalLiters: converted.canonicalLiters,
                  qualityStatus: nextQualityStatus,
                }
              : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
          },
          select: {
            id: true,
            householdId: true,
            waterMeterId: true,
            recordedAt: true,
            rawValue: true,
            rawUnit: true,
            canonicalLiters: true,
            source: true,
            qualityStatus: true,
            notes: true,
            recordedByUserId: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'METER_READING_CORRECTED',
          entityType: 'meter_reading',
          entityId: existing.id,
          requestId,
          metadata: {
            previousCanonicalLiters: existing.canonicalLiters.toFixed(3),
            nextCanonicalLiters: updated.canonicalLiters.toFixed(3),
            ...(input.correctionReason ? { correctionReason: input.correctionReason } : {}),
          },
        });

        if (converted) {
          await tx.recommendation.updateMany({
            where: {
              householdId: membership.householdId,
              status: 'ACTIVE',
            },
            data: { expiresAt: new Date() },
          });
        }

        return { reading: serializeReading(updated) };
      },
    );
  }

  @Delete('readings/:readingId')
  async deleteReading(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('readingId') readingId: string,
    @Req() req: FastifyRequest,
  ) {
    const validReadingId = assertUuid(readingId, 'readingId');
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const existing = await tx.meterReading.findFirst({
          where: { id: validReadingId, householdId: membership.householdId },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Meter reading not found' });
        }

        await tx.meterReading.delete({ where: { id: existing.id } });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'METER_READING_DELETED',
          entityType: 'meter_reading',
          entityId: existing.id,
          requestId,
          metadata: {
            waterMeterId: existing.waterMeterId,
            recordedAt: existing.recordedAt.toISOString(),
            canonicalLiters: existing.canonicalLiters.toFixed(3),
          },
        });

        await tx.recommendation.updateMany({
          where: {
            householdId: membership.householdId,
            status: 'ACTIVE',
          },
          data: { expiresAt: new Date() },
        });

        return { deleted: true, readingId: existing.id };
      },
    );
  }
}
