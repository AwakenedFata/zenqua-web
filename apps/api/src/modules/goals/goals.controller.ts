import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { isoDateSchema, parseSchema } from '../../common/validation/zod.js';
import {
  parseNonNegativeDecimalToScaled,
  formatScaledDecimal,
} from '../../common/volume/volume.util.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';

const createGoalSchema = z.object({
  targetLitersPerDay: z.union([z.string(), z.number()]),
  effectiveFrom: isoDateSchema.optional(),
});

function todayInTimezone(timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function serializeGoal(g: {
  id: string;
  householdId: string;
  targetLitersPerDay: { toFixed(dp: number): string };
  effectiveFrom: Date;
  createdByUserId: string;
  createdAt: Date;
}) {
  return {
    id: g.id,
    householdId: g.householdId,
    targetLitersPerDay: g.targetLitersPerDay.toFixed(3),
    effectiveFrom: g.effectiveFrom.toISOString().slice(0, 10),
    createdByUserId: g.createdByUserId,
    createdAt: g.createdAt,
  };
}

@Controller('households/:householdId/goals')
@UseGuards(AuthGuard)
export class GoalsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get()
  async listGoals(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const household = await tx.household.findUniqueOrThrow({
          where: { id: membership.householdId },
          select: { timezone: true },
        });
        const todayStr = todayInTimezone(household.timezone);

        const goals = await tx.consumptionGoal.findMany({
          where: { householdId: membership.householdId },
          orderBy: { effectiveFrom: 'desc' },
          take: 100,
        });

        const serialized = goals.map(serializeGoal);
        const activeGoal = serialized.find((g) => g.effectiveFrom <= todayStr) ?? null;

        return {
          householdTimezone: household.timezone,
          activeGoal,
          history: serialized,
        };
      },
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createGoal(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const input = parseSchema(createGoalSchema, body);
    const scaled = parseNonNegativeDecimalToScaled(input.targetLitersPerDay, 'targetLitersPerDay');
    if (scaled <= 0n) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: [
          { field: 'targetLitersPerDay', message: 'Daily target must be greater than 0 L/day' },
        ],
      });
    }
    const formattedTarget = formatScaledDecimal(scaled);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const household = await tx.household.findUniqueOrThrow({
          where: { id: membership.householdId },
          select: { timezone: true },
        });
        const effectiveDateStr = input.effectiveFrom ?? todayInTimezone(household.timezone);
        const effectiveFrom = new Date(`${effectiveDateStr}T00:00:00.000Z`);

        const duplicate = await tx.consumptionGoal.findFirst({
          where: { householdId: membership.householdId, effectiveFrom },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException({
            code: 'GOAL_DATE_CONFLICT',
            message: `A household target already exists for effective date ${effectiveDateStr}`,
          });
        }

        const goal = await tx.consumptionGoal.create({
          data: {
            householdId: membership.householdId,
            targetLitersPerDay: formattedTarget,
            effectiveFrom,
            createdByUserId: user.userId,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'GOAL_CREATED',
          entityType: 'consumption_goal',
          entityId: goal.id,
          requestId,
          metadata: {
            targetLitersPerDay: formattedTarget,
            effectiveFrom: effectiveDateStr,
          },
        });

        // Expire ALL cached active recommendations (both RULES and AI_ENRICHED) so next read reflects updated target
        await tx.recommendation.updateMany({
          where: {
            householdId: membership.householdId,
            status: 'ACTIVE',
          },
          data: { expiresAt: new Date() },
        });

        return { goal: serializeGoal(goal) };
      },
    );
  }
}
