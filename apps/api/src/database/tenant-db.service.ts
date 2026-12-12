import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { type Logger } from 'pino';
import { APP_LOGGER } from '../common/logging/logger.js';
import { assertUuid } from '../common/validation/zod.js';
import { type Prisma } from '../generated/prisma/client.js';
import { type HouseholdRole } from '../generated/prisma/enums.js';
import { DatabaseService } from './database.service.js';

export interface VerifiedMembership {
  id: string;
  householdId: string;
  userId: string;
  role: HouseholdRole;
}

export interface HouseholdTxOptions {
  requiredRole?: HouseholdRole;
  requestId?: string;
}

/**
 * Enforces the mandatory 8-step fail-closed transaction-scoped RLS bootstrap sequence (DEC-013 & DEC-019).
 * Every domain read/write executes inside a Prisma interactive transaction using transaction-local set_config(..., true).
 */
@Injectable()
export class TenantDbService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  async withUserContext<T>(
    userId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const validUserId = assertUuid(userId, 'userId');
    return this.db.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${validUserId}, true)`;
      return fn(tx);
    });
  }

  async withHouseholdContext<T>(
    userId: string,
    householdId: string,
    options: HouseholdTxOptions,
    fn: (tx: Prisma.TransactionClient, membership: VerifiedMembership) => Promise<T>,
  ): Promise<T> {
    const validUserId = assertUuid(userId, 'userId');
    const validHouseholdId = assertUuid(householdId, 'householdId');
    const requiredRole = options.requiredRole ?? 'MEMBER';

    return this.db.prisma.$transaction(async (tx) => {
      // Step 3: Set transaction-local user bootstrap context from verified JWT subject
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${validUserId}, true)`;

      // Step 4: Query household_members through the same tx under user-scoped bootstrap SELECT RLS policy
      const membership = await tx.householdMember.findFirst({
        where: {
          householdId: validHouseholdId,
          userId: validUserId,
          status: 'ACTIVE',
        },
        select: {
          id: true,
          householdId: true,
          userId: true,
          role: true,
        },
      });

      // Step 5: Fail closed — roll back tx WITHOUT setting app.current_household_id if unauthorized
      if (!membership || (requiredRole === 'OWNER' && membership.role !== 'OWNER')) {
        this.logger.warn(
          {
            event: 'rls_bootstrap_denied',
            entryPoint: 'http_api',
            requestId: options.requestId ?? 'unknown',
            requiredRole,
            hasMembership: Boolean(membership),
          },
          'Household membership or role check failed closed',
        );
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'You do not have permission to access this household resource',
        });
      }

      // Step 6: Set transaction-local household context strictly from database-verified membership record
      await tx.$executeRaw`SELECT set_config('app.current_household_id', ${membership.householdId}, true)`;

      // Step 7: Execute ALL tenant-scoped queries through the same tx
      return fn(tx, membership);
    });
  }
}
