import {
  Body,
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
import { assertUuid, parseSchema } from '../../common/validation/zod.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { TirtaAiService } from '../ai/tirta-ai.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { EndpointRateLimitService } from '../intelligence/endpoint-rate-limit.service.js';
import { WaterIntelligenceService } from '../intelligence/water-intelligence.service.js';

const listRecommendationsQuerySchema = z.object({
  status: z.enum(['ACTIVE', 'COMPLETED', 'DISMISSED']).default('ACTIVE'),
});

const feedbackSchema = z.object({
  feedback: z.enum(['HELPFUL', 'NOT_HELPFUL', 'COMPLETED']),
});

@Controller('households/:householdId/recommendations')
@UseGuards(AuthGuard)
export class RecommendationsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(WaterIntelligenceService) private readonly intelligence: WaterIntelligenceService,
    @Inject(EndpointRateLimitService) private readonly rateLimit: EndpointRateLimitService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(TirtaAiService) private readonly tirtaAi: TirtaAiService,
  ) {}

  @Get()
  async listRecommendations(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseSchema(listRecommendationsQuerySchema, query);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) =>
        this.intelligence.getOrRefreshRuleRecommendations(tx, {
          householdId: membership.householdId,
          statusFilter: parsed.status,
          forceRefresh: false,
          actorUserId: user.userId,
          requestId,
        }),
    );
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshRecommendations(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    this.rateLimit.assertWithinLimit(`recs:refresh:${user.userId}`, 10, 60_000);
    const validHid = assertUuid(householdId, 'householdId');
    const requestId = String(req.id);

    return this.tirtaAi.refreshRecommendationsWithOptionalAi(user.userId, validHid, requestId);
  }

  @Patch(':recommendationId/feedback')
  async submitFeedback(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('recommendationId') recommendationId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validRecId = assertUuid(recommendationId, 'recommendationId');
    const input = parseSchema(feedbackSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId },
      async (tx, membership) => {
        const existing = await tx.recommendation.findFirst({
          where: { id: validRecId, householdId: membership.householdId },
          select: { id: true, status: true, evidenceSnapshot: true },
        });
        if (!existing) {
          throw new NotFoundException({
            code: 'NOT_FOUND',
            message: 'Recommendation not found',
          });
        }

        const nextStatus =
          input.feedback === 'COMPLETED'
            ? 'COMPLETED'
            : input.feedback === 'NOT_HELPFUL'
              ? 'DISMISSED'
              : 'ACTIVE';

        const prevSnap =
          existing.evidenceSnapshot && typeof existing.evidenceSnapshot === 'object'
            ? (existing.evidenceSnapshot as Record<string, unknown>)
            : {};

        const nextSnap = {
          ...prevSnap,
          feedback: input.feedback,
          feedbackUpdatedAt: new Date().toISOString(),
          feedbackByUserId: user.userId,
        };

        const updated = await tx.recommendation.update({
          where: { id: existing.id },
          data: {
            status: nextStatus,
            evidenceSnapshot: nextSnap as unknown as Prisma.InputJsonValue,
          },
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

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'RECOMMENDATION_FEEDBACK_RECORDED',
          entityType: 'recommendation',
          entityId: updated.id,
          requestId,
          metadata: {
            feedback: input.feedback,
            previousStatus: existing.status,
            newStatus: updated.status,
          },
        });

        return { recommendation: updated };
      },
    );
  }
}
