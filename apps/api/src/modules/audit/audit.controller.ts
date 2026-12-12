import { Controller, Get, Inject, Param, Query, Req, UseGuards } from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { buildPaginationMeta, parsePagination } from '../../common/pagination/pagination.util.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';

@Controller('households/:householdId/audit-logs')
@UseGuards(AuthGuard)
export class AuditController {
  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {}

  @Get()
  async listAuditLogs(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Query() query: Record<string, unknown>,
    @Req() req: FastifyRequest,
  ) {
    const pagination = parsePagination(query);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId: String(req.id) },
      async (tx, membership) => {
        const [items, totalItems] = await Promise.all([
          tx.auditLog.findMany({
            where: { householdId: membership.householdId },
            orderBy: { createdAt: 'desc' },
            skip: pagination.skip,
            take: pagination.take,
            select: {
              id: true,
              householdId: true,
              actorUserId: true,
              action: true,
              entityType: true,
              entityId: true,
              requestId: true,
              metadata: true,
              createdAt: true,
            },
          }),
          tx.auditLog.count({ where: { householdId: membership.householdId } }),
        ]);

        return {
          data: items,
          pagination: buildPaginationMeta(pagination.page, pagination.pageSize, totalItems),
        };
      },
    );
  }
}
