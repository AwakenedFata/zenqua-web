import { createHash } from 'node:crypto';
import {
  Body,
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { parseSchema } from '../../common/validation/zod.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { type HouseholdRole } from '../../generated/prisma/enums.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';
import { EndpointRateLimitService } from '../intelligence/endpoint-rate-limit.service.js';

const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16).max(256),
});

interface AcceptedInvitationRow {
  membership_id: string;
  household_id: string;
  role: HouseholdRole;
}

@Controller('invitations')
@UseGuards(AuthGuard)
export class InvitationsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(EndpointRateLimitService) private readonly rateLimit: EndpointRateLimitService,
  ) {}

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  async acceptInvitation(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    this.rateLimit.assertWithinLimit(`invitations:accept:${user.userId}`, 10, 15 * 60_000);
    const input = parseSchema(acceptInvitationSchema, body);
    const tokenHash = createHash('sha256').update(input.token).digest('hex');
    const requestId = String(req.id);
    const callerEmail = user.email ?? null;

    try {
      return await this.tenantDb.withUserContext(user.userId, async (tx) => {
        const rows = await tx.$queryRaw<AcceptedInvitationRow[]>`
          SELECT membership_id, household_id, role
          FROM public.accept_household_invitation(${tokenHash}, ${requestId}, ${callerEmail})
        `;
        const row = rows[0];
        if (!row) {
          throw new NotFoundException({
            code: 'INVITATION_INVALID_OR_EXPIRED',
            message: 'Invitation token is invalid or expired',
          });
        }
        return {
          membership: {
            membershipId: row.membership_id,
            householdId: row.household_id,
            role: row.role,
          },
        };
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('INVITATION_INVALID_OR_EXPIRED')) {
        throw new NotFoundException({
          code: 'INVITATION_INVALID_OR_EXPIRED',
          message: 'Invitation token is invalid or expired',
        });
      }
      if (msg.includes('ALREADY_HOUSEHOLD_MEMBER')) {
        throw new ConflictException({
          code: 'ALREADY_HOUSEHOLD_MEMBER',
          message: 'You are already an active member of this household',
        });
      }
      throw error;
    }
  }
}
