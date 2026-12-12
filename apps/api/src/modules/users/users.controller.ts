import { Body, Controller, Get, Inject, Patch, Req, UseGuards } from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { parseSchema } from '../../common/validation/zod.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';

const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120).optional(),
    preferredUnit: z.enum(['LITER', 'CUBIC_METER']).optional(),
  })
  .refine((data) => data.displayName !== undefined || data.preferredUnit !== undefined, {
    message: 'At least one field (displayName or preferredUnit) must be provided',
  });

@Controller('me')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  @Get()
  async getMe(@CurrentUser() user: AuthUser) {
    return this.tenantDb.withUserContext(user.userId, async (tx) => {
      const profile = await tx.profile.upsert({
        where: { userId: user.userId },
        update: {},
        create: {
          userId: user.userId,
          displayName: 'Pengguna ZenQua',
          preferredUnit: 'LITER',
        },
        select: {
          userId: true,
          displayName: true,
          preferredUnit: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const memberships = await tx.householdMember.findMany({
        where: { userId: user.userId, status: 'ACTIVE' },
        select: {
          id: true,
          householdId: true,
          role: true,
          joinedAt: true,
          household: {
            select: {
              id: true,
              name: true,
              timezone: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      });

      return {
        profile,
        households: memberships.map((m) => ({
          membershipId: m.id,
          householdId: m.household.id,
          name: m.household.name,
          timezone: m.household.timezone,
          role: m.role,
          joinedAt: m.joinedAt,
        })),
      };
    });
  }

  @Patch()
  async updateMe(@CurrentUser() user: AuthUser, @Body() body: unknown, @Req() req: FastifyRequest) {
    const input = parseSchema(updateProfileSchema, body);

    return this.tenantDb.withUserContext(user.userId, async (tx) => {
      const profile = await tx.profile.upsert({
        where: { userId: user.userId },
        update: {
          ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
          ...(input.preferredUnit !== undefined ? { preferredUnit: input.preferredUnit } : {}),
        },
        create: {
          userId: user.userId,
          displayName: input.displayName ?? 'Pengguna ZenQua',
          preferredUnit: input.preferredUnit ?? 'LITER',
        },
        select: {
          userId: true,
          displayName: true,
          preferredUnit: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.audit.record(tx, {
        householdId: null,
        actorUserId: user.userId,
        action: 'PROFILE_UPDATED',
        entityType: 'profile',
        entityId: user.userId,
        requestId: String(req.id),
        metadata: {
          preferredUnit: profile.preferredUnit,
          displayNameUpdated: input.displayName !== undefined,
        },
      });

      return { profile };
    });
  }
}
