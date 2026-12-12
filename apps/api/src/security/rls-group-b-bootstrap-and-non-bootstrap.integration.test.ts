import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppLogger } from '../common/logging/logger.js';
import { parseApiEnv } from '../config/env.schema.js';
import { DatabaseService } from '../database/database.service.js';
import { TenantDbService } from '../database/tenant-db.service.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

describe('DEC-013 & DEC-019 Group B: Bootstrap & Non-Bootstrap RLS Policies (as zenqua_app_runtime)', () => {
  let db: DatabaseService;
  let tenantDb: TenantDbService;
  const userA = randomUUID();
  const userAMember = randomUUID();
  const userB = randomUUID();
  let householdA = '';
  let householdB = '';

  beforeAll(async () => {
    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
    });
    db = new DatabaseService(config);
    tenantDb = new TenantDbService(db, createAppLogger(config));

    // Seed profiles for User A, User A Member, and User B
    for (const [uid, name] of [
      [userA, 'User A Owner'],
      [userAMember, 'User A CoMember'],
      [userB, 'User B Owner'],
    ] as const) {
      await tenantDb.withUserContext(uid, async (tx) => {
        await tx.profile.create({ data: { userId: uid, displayName: name } });
      });
    }

    // Create Household A & Household B via audited SECURITY DEFINER function
    householdA = await tenantDb.withUserContext(userA, async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.create_household_with_owner('GroupB House A', 'Asia/Jakarta', 'gb-a')
      `;
      return rows[0]!.id;
    });

    householdB = await tenantDb.withUserContext(userB, async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.create_household_with_owner('GroupB House B', 'Asia/Jakarta', 'gb-b')
      `;
      return rows[0]!.id;
    });

    // Invite userAMember into Household A via SHA-256 token + accept_household_invitation
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    await tenantDb.withHouseholdContext(
      userA,
      householdA,
      { requiredRole: 'OWNER' },
      async (tx) => {
        await tx.householdInvitation.create({
          data: {
            householdId: householdA,
            role: 'MEMBER',
            tokenHash,
            status: 'PENDING',
            invitedByUserId: userA,
            expiresAt: new Date(Date.now() + 3600_000),
          },
        });
      },
    );

    await tenantDb.withUserContext(userAMember, async (tx) => {
      await tx.$queryRaw`
        SELECT * FROM public.accept_household_invitation(${tokenHash}, 'gb-accept')
      `;
    });
  });

  afterAll(async () => {
    await db.onModuleDestroy();
  });

  it('B1 & B2: bootstrap policy returns ONLY caller own household_members rows, and 0 rows when user context is unset', async () => {
    const ownForA = await tenantDb.withUserContext(userA, async (tx) =>
      tx.householdMember.findMany({ select: { householdId: true, userId: true } }),
    );
    expect(ownForA).toEqual([{ householdId: householdA, userId: userA }]);

    const unsetMembers = await db.prisma.$transaction(async (tx) => tx.householdMember.findMany());
    const unsetProfiles = await db.prisma.$transaction(async (tx) => tx.profile.findMany());
    expect(unsetMembers).toEqual([]);
    expect(unsetProfiles).toEqual([]);
  });

  it('B3: household-scoped tables return 0 rows and reject writes during user-only bootstrap', async () => {
    const meters = await tenantDb.withUserContext(userA, async (tx) => tx.waterMeter.findMany());
    expect(meters).toEqual([]);

    await expect(
      tenantDb.withUserContext(userA, async (tx) => {
        await tx.waterMeter.create({
          data: { householdId: householdA, name: 'No Household Context', sourceUnit: 'LITER' },
        });
      }),
    ).rejects.toThrow(/row-level security/i);
  });

  it('B4: targeting Household B as User A fails closed (403) without ever setting app.current_household_id', async () => {
    await expect(
      tenantDb.withHouseholdContext(userA, householdB, { requiredRole: 'MEMBER' }, async () => {
        throw new Error('SHOULD_NEVER_EXECUTE');
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('B5 (DEC-019 Path 1): blocks direct INSERT into household_members so attacker cannot attach OWNER to another household', async () => {
    await expect(
      tenantDb.withUserContext(userA, async (tx) => {
        await tx.householdMember.create({
          data: {
            householdId: householdB,
            userId: userA,
            role: 'OWNER',
            status: 'ACTIVE',
          },
        });
      }),
    ).rejects.toThrow(/row-level security/i);
  });

  it('B6 (DEC-019 Path 2): non-member cannot enumerate invitations and forged/expired/revoked tokens fail closed', async () => {
    // Create an expired and a revoked invitation on Household B
    const expiredHash = createHash('sha256').update(randomBytes(32)).digest('hex');
    const revokedHash = createHash('sha256').update(randomBytes(32)).digest('hex');
    const forgedHash = createHash('sha256').update('forged-token-never-exists').digest('hex');

    await tenantDb.withHouseholdContext(
      userB,
      householdB,
      { requiredRole: 'OWNER' },
      async (tx) => {
        await tx.householdInvitation.createMany({
          data: [
            {
              householdId: householdB,
              role: 'MEMBER',
              tokenHash: expiredHash,
              status: 'PENDING',
              invitedByUserId: userB,
              expiresAt: new Date(Date.now() - 60_000),
            },
            {
              householdId: householdB,
              role: 'MEMBER',
              tokenHash: revokedHash,
              status: 'REVOKED',
              invitedByUserId: userB,
              expiresAt: new Date(Date.now() + 3600_000),
            },
          ],
        });
      },
    );

    // Non-member User A queries household_invitations without WHERE -> 0 rows
    const visibleToUserA = await tenantDb.withUserContext(userA, async (tx) =>
      tx.householdInvitation.findMany(),
    );
    expect(visibleToUserA).toEqual([]);

    // Expired, revoked, and forged tokens all fail with identical INVITATION_INVALID_OR_EXPIRED
    for (const badHash of [expiredHash, revokedHash, forgedHash]) {
      await expect(
        tenantDb.withUserContext(userA, async (tx) => {
          await tx.$queryRaw`SELECT * FROM public.accept_household_invitation(${badHash}, 'gb-bad')`;
        }),
      ).rejects.toThrow(/INVITATION_INVALID_OR_EXPIRED/);
    }
  });

  it('B7 (DEC-019 Path 3): co-member profile visibility is scoped strictly to verified household; cross-member UPDATE blocked', async () => {
    const visibleProfiles = await tenantDb.withHouseholdContext(
      userAMember,
      householdA,
      { requiredRole: 'MEMBER' },
      async (tx) => tx.profile.findMany({ select: { userId: true, displayName: true } }),
    );
    const ids = visibleProfiles.map((p) => p.userId).sort();
    expect(ids).toEqual([userA, userAMember].sort());
    expect(ids).not.toContain(userB);

    // Co-member cannot UPDATE Owner A's profile (0 rows updated)
    const updatedCount = await tenantDb.withHouseholdContext(
      userAMember,
      householdA,
      { requiredRole: 'MEMBER' },
      async (tx) => {
        const res = await tx.profile.updateMany({
          where: { userId: userA },
          data: { displayName: 'Tampered Name' },
        });
        return res.count;
      },
    );
    expect(updatedCount).toBe(0);
  });

  it('B8 (DEC-019 Path 4): MEMBER cannot mutate households or view/create invitations even inside verified household RLS context', async () => {
    const results = await tenantDb.withHouseholdContext(
      userAMember,
      householdA,
      { requiredRole: 'MEMBER' },
      async (tx) => {
        const householdUpd = await tx.household.updateMany({
          where: { id: householdA },
          data: { name: 'Renamed by Member' },
        });
        const visibleInvites = await tx.householdInvitation.findMany();
        return { householdUpd: householdUpd.count, visibleInvites };
      },
    );
    expect(results.householdUpd).toBe(0);
    expect(results.visibleInvites).toEqual([]);

    await expect(
      tenantDb.withHouseholdContext(
        userAMember,
        householdA,
        { requiredRole: 'MEMBER' },
        async (tx) => {
          await tx.householdInvitation.create({
            data: {
              householdId: householdA,
              role: 'OWNER',
              tokenHash: createHash('sha256').update(randomBytes(32)).digest('hex'),
              status: 'PENDING',
              invitedByUserId: userAMember,
              expiresAt: new Date(Date.now() + 3600_000),
            },
          });
        },
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('B9 (SEC-HIGH-2 Migration 0004): email-bound invitations reject mismatched or null caller email and accept exact case-insensitive match', async () => {
    const targetEmail = 'Undangan.Khusus@Example.com';
    const rawBound = randomBytes(32).toString('base64url');
    const boundHash = createHash('sha256').update(rawBound).digest('hex');
    const invitedUser = randomUUID();

    await tenantDb.withHouseholdContext(
      userA,
      householdA,
      { requiredRole: 'OWNER' },
      async (tx) => {
        await tx.householdInvitation.create({
          data: {
            householdId: householdA,
            invitedEmail: targetEmail,
            role: 'MEMBER',
            tokenHash: boundHash,
            status: 'PENDING',
            invitedByUserId: userA,
            expiresAt: new Date(Date.now() + 3600_000),
          },
        });
      },
    );

    // Wrong email & null email both fail closed with identical INVITATION_INVALID_OR_EXPIRED
    await expect(
      tenantDb.withUserContext(userB, async (tx) => {
        await tx.$queryRaw`
          SELECT * FROM public.accept_household_invitation(${boundHash}, 'gb-wrong-email', 'intruder@example.com')
        `;
      }),
    ).rejects.toThrow(/INVITATION_INVALID_OR_EXPIRED/);

    await expect(
      tenantDb.withUserContext(userB, async (tx) => {
        await tx.$queryRaw`
          SELECT * FROM public.accept_household_invitation(${boundHash}, 'gb-null-email', ${null})
        `;
      }),
    ).rejects.toThrow(/INVITATION_INVALID_OR_EXPIRED/);

    // Matching email (case-insensitive) succeeds
    const accepted = await tenantDb.withUserContext(
      invitedUser,
      async (tx) =>
        tx.$queryRaw<{ household_id: string; role: string }[]>`
        SELECT household_id, role FROM public.accept_household_invitation(${boundHash}, 'gb-right-email', 'undangan.khusus@example.com')
      `,
    );
    expect(accepted[0]?.household_id).toBe(householdA);
    expect(accepted[0]?.role).toBe('MEMBER');
  });

  it('B10 (SEC-LOW-3 Migration 0004): chat_sessions and chat_messages RLS isolate private threads between co-members at DB layer', async () => {
    const sessionId = await tenantDb.withHouseholdContext(
      userA,
      householdA,
      { requiredRole: 'OWNER' },
      async (tx) => {
        const s = await tx.chatSession.create({
          data: { householdId: householdA, userId: userA, title: 'Sesi Rahasia Owner' },
        });
        await tx.chatMessage.create({
          data: {
            householdId: householdA,
            chatSessionId: s.id,
            role: 'USER',
            content: 'Pesan pribadi Owner',
          },
        });
        return s.id;
      },
    );

    // Unfiltered SELECT by co-member userAMember inside SAME Household A sees 0 rows at Postgres RLS layer
    const visibleToCoMember = await tenantDb.withHouseholdContext(
      userAMember,
      householdA,
      { requiredRole: 'MEMBER' },
      async (tx) => {
        const sessions = await tx.chatSession.findMany();
        const messages = await tx.chatMessage.findMany();
        return { sessions, messages };
      },
    );
    expect(visibleToCoMember.sessions).toEqual([]);
    expect(visibleToCoMember.messages).toEqual([]);

    // Co-member attempting to inject a message into Owner's session fails RLS WITH CHECK
    await expect(
      tenantDb.withHouseholdContext(
        userAMember,
        householdA,
        { requiredRole: 'MEMBER' },
        async (tx) => {
          await tx.chatMessage.create({
            data: {
              householdId: householdA,
              chatSessionId: sessionId,
              role: 'USER',
              content: 'Injected cross-user message',
            },
          });
        },
      ),
    ).rejects.toThrow(/row-level security/i);
  });
});
