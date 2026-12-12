import { createHash, randomBytes } from 'node:crypto';
import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { type FastifyRequest } from 'fastify';
import { z } from 'zod';
import { assertUuid, assertValidIanaTimezone, parseSchema } from '../../common/validation/zod.js';
import { API_CONFIG, type ApiConfig } from '../../config/env.schema.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { type HouseholdRole } from '../../generated/prisma/enums.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { type AuthUser } from '../auth/jwt-verifier.service.js';

const createHouseholdSchema = z.object({
  name: z.string().trim().min(1).max(120),
  timezone: z.string().trim().min(1).max(64).default('Asia/Jakarta'),
});

const updateHouseholdSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  })
  .refine((d) => d.name !== undefined || d.timezone !== undefined, {
    message: 'At least one field (name or timezone) must be provided',
  });

const updateMemberRoleSchema = z.object({
  role: z.enum(['OWNER', 'MEMBER']),
});

const createInvitationSchema = z.object({
  invitedEmail: z.string().trim().email().max(254).optional(),
  role: z.enum(['OWNER', 'MEMBER']).default('MEMBER'),
  expiresInHours: z.coerce.number().int().min(1).max(168).default(72),
});

interface CreatedHouseholdRow {
  id: string;
  name: string;
  timezone: string;
  created_by_user_id: string;
  created_at: Date;
  updated_at: Date;
}

@Controller('households')
@UseGuards(AuthGuard)
export class HouseholdsController {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createHousehold(
    @CurrentUser() user: AuthUser,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const input = parseSchema(createHouseholdSchema, body);
    const timezone = assertValidIanaTimezone(input.timezone);
    const requestId = String(req.id);

    return this.tenantDb.withUserContext(user.userId, async (tx) => {
      const rows = await tx.$queryRaw<CreatedHouseholdRow[]>`
        SELECT id, name, timezone, created_by_user_id, created_at, updated_at
        FROM public.create_household_with_owner(${input.name}, ${timezone}, ${requestId})
      `;
      const row = rows[0];
      if (!row) {
        throw new Error('Failed to create household');
      }

      return {
        household: {
          id: row.id,
          name: row.name,
          timezone: row.timezone,
          createdByUserId: row.created_by_user_id,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          role: 'OWNER' as HouseholdRole,
        },
      };
    });
  }

  @Get()
  async listHouseholds(@CurrentUser() user: AuthUser) {
    return this.tenantDb.withUserContext(user.userId, async (tx) => {
      const memberships = await tx.householdMember.findMany({
        where: { userId: user.userId, status: 'ACTIVE' },
        select: {
          role: true,
          joinedAt: true,
          household: {
            select: {
              id: true,
              name: true,
              timezone: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      });

      return {
        data: memberships.map((m) => ({
          id: m.household.id,
          name: m.household.name,
          timezone: m.household.timezone,
          role: m.role,
          joinedAt: m.joinedAt,
          createdAt: m.household.createdAt,
          updatedAt: m.household.updatedAt,
        })),
      };
    });
  }

  @Get(':householdId')
  async getHousehold(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const household = await tx.household.findUnique({
          where: { id: membership.householdId },
          select: {
            id: true,
            name: true,
            timezone: true,
            createdByUserId: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        if (!household) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Household not found' });
        }
        return { household: { ...household, role: membership.role } };
      },
    );
  }

  @Patch(':householdId')
  async updateHousehold(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const input = parseSchema(updateHouseholdSchema, body);
    const timezone =
      input.timezone !== undefined ? assertValidIanaTimezone(input.timezone) : undefined;
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const updated = await tx.household.update({
          where: { id: membership.householdId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(timezone !== undefined ? { timezone } : {}),
          },
          select: {
            id: true,
            name: true,
            timezone: true,
            createdAt: true,
            updatedAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'HOUSEHOLD_UPDATED',
          entityType: 'household',
          entityId: membership.householdId,
          requestId,
          metadata: {
            name: updated.name,
            timezone: updated.timezone,
          },
        });

        return { household: { ...updated, role: membership.role } };
      },
    );
  }

  @Get(':householdId/members')
  async listMembers(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'MEMBER', requestId: String(req.id) },
      async (tx, membership) => {
        const members = await tx.householdMember.findMany({
          where: { householdId: membership.householdId, status: 'ACTIVE' },
          select: {
            id: true,
            userId: true,
            role: true,
            status: true,
            joinedAt: true,
          },
          orderBy: { joinedAt: 'asc' },
          take: 100,
        });

        const userIds = members.map((m) => m.userId);
        const profiles = await tx.profile.findMany({
          where: { userId: { in: userIds } },
          select: { userId: true, displayName: true },
        });
        const displayNameByUserId = new Map(profiles.map((p) => [p.userId, p.displayName]));

        return {
          data: members.map((m) => ({
            membershipId: m.id,
            userId: m.userId,
            displayName: displayNameByUserId.get(m.userId) ?? 'Anggota Rumah Tangga',
            role: m.role,
            status: m.status,
            joinedAt: m.joinedAt,
          })),
        };
      },
    );
  }

  @Patch(':householdId/members/:memberId')
  async updateMemberRole(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const validMemberId = assertUuid(memberId, 'memberId');
    const input = parseSchema(updateMemberRoleSchema, body);
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const ownerLockKey = `zenqua:owners:${membership.householdId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerLockKey}))`;

        const target = await tx.householdMember.findFirst({
          where: { id: validMemberId, householdId: membership.householdId, status: 'ACTIVE' },
        });
        if (!target) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Member not found' });
        }

        if (target.role === 'OWNER' && input.role !== 'OWNER') {
          const ownerCount = await tx.householdMember.count({
            where: { householdId: membership.householdId, role: 'OWNER', status: 'ACTIVE' },
          });
          if (ownerCount <= 1) {
            throw new ConflictException({
              code: 'SOLE_OWNER_REQUIRED',
              message: 'Household must retain at least one active OWNER',
            });
          }
        }

        const updated = await tx.householdMember.update({
          where: { id: target.id },
          data: { role: input.role },
          select: { id: true, userId: true, role: true, status: true, joinedAt: true },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'MEMBER_ROLE_UPDATED',
          entityType: 'household_member',
          entityId: target.id,
          requestId,
          metadata: { previousRole: target.role, nextRole: updated.role },
        });

        return { member: updated };
      },
    );
  }

  @Delete(':householdId/members/:memberId')
  @HttpCode(HttpStatus.OK)
  async removeMember(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('memberId') memberId: string,
    @Req() req: FastifyRequest,
  ) {
    const validMemberId = assertUuid(memberId, 'memberId');
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const ownerLockKey = `zenqua:owners:${membership.householdId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ownerLockKey}))`;

        const target = await tx.householdMember.findFirst({
          where: { id: validMemberId, householdId: membership.householdId, status: 'ACTIVE' },
        });
        if (!target) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Member not found' });
        }

        if (target.role === 'OWNER') {
          const ownerCount = await tx.householdMember.count({
            where: { householdId: membership.householdId, role: 'OWNER', status: 'ACTIVE' },
          });
          if (ownerCount <= 1) {
            throw new ConflictException({
              code: 'SOLE_OWNER_REQUIRED',
              message: 'Cannot remove the sole active OWNER of a household',
            });
          }
        }

        await tx.householdMember.update({
          where: { id: target.id },
          data: { status: 'REMOVED' },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'MEMBER_REMOVED',
          entityType: 'household_member',
          entityId: target.id,
          requestId,
          metadata: { removedUserId: target.userId, previousRole: target.role },
        });

        return { removed: true, membershipId: target.id };
      },
    );
  }

  @Get(':householdId/invitations')
  async listInvitations(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Req() req: FastifyRequest,
  ) {
    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId: String(req.id) },
      async (tx, membership) => {
        const invitations = await tx.householdInvitation.findMany({
          where: { householdId: membership.householdId },
          orderBy: { createdAt: 'desc' },
          take: 100,
          select: {
            id: true,
            householdId: true,
            invitedEmail: true,
            role: true,
            status: true,
            expiresAt: true,
            acceptedAt: true,
            createdAt: true,
          },
        });

        return {
          data: invitations,
          demoMode: !this.config.smtpConfigured,
          deliveryNotice: this.config.smtpConfigured ? null : '[DEMO MODE — Email Not Sent]',
        };
      },
    );
  }

  @Post(':householdId/invitations')
  @HttpCode(HttpStatus.CREATED)
  async createInvitation(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Body() body: unknown,
    @Req() req: FastifyRequest,
  ) {
    const input = parseSchema(createInvitationSchema, body);
    const requestId = String(req.id);
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + input.expiresInHours * 3600_000);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const invitation = await tx.householdInvitation.create({
          data: {
            householdId: membership.householdId,
            invitedEmail: input.invitedEmail ?? null,
            role: input.role,
            tokenHash,
            status: 'PENDING',
            invitedByUserId: user.userId,
            expiresAt,
          },
          select: {
            id: true,
            householdId: true,
            invitedEmail: true,
            role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'INVITATION_CREATED',
          entityType: 'household_invitation',
          entityId: invitation.id,
          requestId,
          metadata: {
            role: invitation.role,
            expiresAt: invitation.expiresAt.toISOString(),
            demoMode: !this.config.smtpConfigured,
          },
        });

        return {
          invitation,
          inviteToken: rawToken,
          demoMode: !this.config.smtpConfigured,
          deliveryNotice: this.config.smtpConfigured ? null : '[DEMO MODE — Email Not Sent]',
        };
      },
    );
  }

  @Delete(':householdId/invitations/:invitationId')
  async revokeInvitation(
    @CurrentUser() user: AuthUser,
    @Param('householdId') householdId: string,
    @Param('invitationId') invitationId: string,
    @Req() req: FastifyRequest,
  ) {
    const validInvitationId = assertUuid(invitationId, 'invitationId');
    const requestId = String(req.id);

    return this.tenantDb.withHouseholdContext(
      user.userId,
      householdId,
      { requiredRole: 'OWNER', requestId },
      async (tx, membership) => {
        const existing = await tx.householdInvitation.findFirst({
          where: { id: validInvitationId, householdId: membership.householdId },
        });
        if (!existing) {
          throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invitation not found' });
        }
        if (existing.status !== 'PENDING') {
          throw new ConflictException({
            code: 'INVITATION_NOT_PENDING',
            message: 'Only pending invitations can be revoked',
          });
        }

        const updated = await tx.householdInvitation.update({
          where: { id: existing.id },
          data: { status: 'REVOKED' },
          select: { id: true, status: true, updatedAt: true },
        });

        await this.audit.record(tx, {
          householdId: membership.householdId,
          actorUserId: user.userId,
          action: 'INVITATION_REVOKED',
          entityType: 'household_invitation',
          entityId: existing.id,
          requestId,
          metadata: { previousStatus: existing.status },
        });

        return { invitation: updated };
      },
    );
  }
}
