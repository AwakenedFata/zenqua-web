import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { type AddressInfo } from 'node:net';
import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.factory.js';
import { parseApiEnv } from '../config/env.schema.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

describe('DEC-013 Group D: Full HTTP CRUD, Auth JWKS, BOLA/IDOR & BFLA API Verification', () => {
  let jwksServer: Server;
  let app: NestFastifyApplication;
  type KeyLike = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
  let privateKey: KeyLike;

  const issuer = 'https://zenqua-group-d.supabase.co/auth/v1';
  const userAOwner = randomUUID();
  const userAMember = randomUUID();
  const userBOwner = randomUUID();

  let tokenA = '';
  let tokenAMember = '';
  let tokenB = '';

  let householdAId = '';
  let householdBId = '';
  let ownerAMembershipId = '';
  let meterAId = '';
  let readingA1Id = '';

  async function signUserJwt(sub: string, email: string): Promise<string> {
    return new SignJWT({ email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-group-d-key' })
      .setSubject(sub)
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256');
    privateKey = pair.privateKey;
    const publicJwk = await exportJWK(pair.publicKey);
    publicJwk.kid = 'zenqua-group-d-key';
    publicJwk.alg = 'ES256';
    publicJwk.use = 'sig';

    jwksServer = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ keys: [publicJwk] }));
    });
    await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
    const port = (jwksServer.address() as AddressInfo).port;

    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
      SUPABASE_JWT_ISSUER: issuer,
      SUPABASE_JWKS_URL: `http://127.0.0.1:${port}/.well-known/jwks.json`,
      SUPABASE_JWT_AUDIENCE: 'authenticated',
      SMTP_CONFIGURED: 'false',
    });

    app = await createApp(config);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    tokenA = await signUserJwt(userAOwner, 'sari@example.com');
    tokenAMember = await signUserJwt(userAMember, 'dimas@example.com');
    tokenB = await signUserJwt(userBOwner, 'budi@example.com');
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
  });

  it('D1: publishes machine-readable OpenAPI 3.1 contract at GET /api/v1/openapi.json and blocks unauthenticated calls (401)', async () => {
    const specRes = await app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(specRes.statusCode).toBe(200);
    expect(specRes.json().openapi).toBe('3.1.0');

    const noAuth = await app.inject({ method: 'GET', url: '/api/v1/me' });
    expect(noAuth.statusCode).toBe(401);
    expect(noAuth.json().error.code).toBe('UNAUTHORIZED');
  });

  it('D2: runs full authenticated onboarding, invitations ([DEMO MODE — Email Not Sent]), sole-owner guard, and co-member listing', async () => {
    // Profile update for User A & User A Member
    const patchMeA = await app.inject({
      method: 'PATCH',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { displayName: 'Sari Owner', preferredUnit: 'CUBIC_METER' },
    });
    expect(patchMeA.statusCode).toBe(200);
    expect(patchMeA.json().profile.displayName).toBe('Sari Owner');

    await app.inject({
      method: 'PATCH',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${tokenAMember}` },
      payload: { displayName: 'Dimas Member', preferredUnit: 'LITER' },
    });

    // User A creates Household A; User B creates Household B
    const hhARes = await app.inject({
      method: 'POST',
      url: '/api/v1/households',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Rumah Keluarga Sari', timezone: 'Asia/Jakarta' },
    });
    expect(hhARes.statusCode).toBe(201);
    householdAId = hhARes.json().household.id;

    const hhBRes = await app.inject({
      method: 'POST',
      url: '/api/v1/households',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { name: 'Rumah Keluarga Budi', timezone: 'Asia/Makassar' },
    });
    expect(hhBRes.statusCode).toBe(201);
    householdBId = hhBRes.json().household.id;

    // Create invitation with SMTP_CONFIGURED=false -> explicit [DEMO MODE — Email Not Sent]
    const invRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/invitations`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { role: 'MEMBER', expiresInHours: 48 },
    });
    expect(invRes.statusCode).toBe(201);
    const invBody = invRes.json();
    expect(invBody.demoMode).toBe(true);
    expect(invBody.deliveryNotice).toBe('[DEMO MODE — Email Not Sent]');
    expect(typeof invBody.inviteToken).toBe('string');

    // User A Member accepts invitation
    const acceptRes = await app.inject({
      method: 'POST',
      url: '/api/v1/invitations/accept',
      headers: { authorization: `Bearer ${tokenAMember}` },
      payload: { token: invBody.inviteToken },
    });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.json().membership.role).toBe('MEMBER');

    // Reusing already-accepted invitation fails closed (404)
    const reuseRes = await app.inject({
      method: 'POST',
      url: '/api/v1/invitations/accept',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { token: invBody.inviteToken },
    });
    expect(reuseRes.statusCode).toBe(404);

    // Members list returns safe co-member display names only (no email PII)
    const membersRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/members`,
      headers: { authorization: `Bearer ${tokenAMember}` },
    });
    expect(membersRes.statusCode).toBe(200);
    const members = membersRes.json().data as Array<{
      membershipId: string;
      userId: string;
      displayName: string;
      role: string;
    }>;
    expect(members.map((m) => m.displayName).sort()).toEqual(['Dimas Member', 'Sari Owner']);
    expect(JSON.stringify(members)).not.toContain('@example.com');
    ownerAMembershipId = members.find((m) => m.userId === userAOwner)!.membershipId;

    // Sole OWNER removal guard returns 409 SOLE_OWNER_REQUIRED
    const soleOwnerDel = await app.inject({
      method: 'DELETE',
      url: `/api/v1/households/${householdAId}/members/${ownerAMembershipId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(soleOwnerDel.statusCode).toBe(409);
    expect(soleOwnerDel.json().error.code).toBe('SOLE_OWNER_REQUIRED');
  });

  it('D3: validates meters, unit lock after reading, decimal-safe m3 -> L conversion, reset confirmation, pagination, goals & audit logs', async () => {
    // Create main meter (m3)
    const meterRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'Meteran Utama PDAM',
        locationLabel: 'Depan Rumah',
        sourceUnit: 'CUBIC_METER',
        contributesToHouseholdTotal: true,
      },
    });
    expect(meterRes.statusCode).toBe(201);
    meterAId = meterRes.json().meter.id;

    // Create reading 1: 142.500 m3 -> 142500.000 L exact
    const r1 = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: '2026-12-01T07:00:00+07:00',
        rawValue: '142.500',
        rawUnit: 'CUBIC_METER',
      },
    });
    expect(r1.statusCode).toBe(201);
    expect(r1.json().reading.canonicalLiters).toBe('142500.000');
    readingA1Id = r1.json().reading.id;

    // Changing meter sourceUnit after readings exist -> 409 METER_UNIT_LOCKED
    const unitLock = await app.inject({
      method: 'PATCH',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { sourceUnit: 'LITER' },
    });
    expect(unitLock.statusCode).toBe(409);
    expect(unitLock.json().error.code).toBe('METER_UNIT_LOCKED');

    // Duplicate exact timestamp -> 409 DUPLICATE_READING_TIMESTAMP
    const dup = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: '2026-12-01T07:00:00+07:00',
        rawValue: '142.600',
        rawUnit: 'CUBIC_METER',
      },
    });
    expect(dup.statusCode).toBe(409);

    // Lower cumulative reading WITHOUT confirmReset -> 422 RESET_CONFIRMATION_REQUIRED
    const unconfirmedReset = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: '2026-12-02T07:00:00+07:00',
        rawValue: '0.250',
        rawUnit: 'CUBIC_METER',
      },
    });
    expect(unconfirmedReset.statusCode).toBe(422);
    expect(unconfirmedReset.json().error.code).toBe('RESET_CONFIRMATION_REQUIRED');

    // Lower cumulative reading WITH confirmReset + resetReason -> 201 METER_REPLACED
    const confirmedReset = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: '2026-12-02T07:00:00+07:00',
        rawValue: '0.250',
        rawUnit: 'CUBIC_METER',
        confirmReset: true,
        resetReason: 'PDAM mengganti meteran baru',
      },
    });
    expect(confirmedReset.statusCode).toBe(201);
    expect(confirmedReset.json().reading.qualityStatus).toBe('METER_REPLACED');
    expect(confirmedReset.json().reading.canonicalLiters).toBe('250.000');

    // Paginated readings list
    const listR = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/readings?page=1&pageSize=1`,
      headers: { authorization: `Bearer ${tokenAMember}` },
    });
    expect(listR.statusCode).toBe(200);
    expect(listR.json().data.length).toBe(1);
    expect(listR.json().pagination).toEqual({
      page: 1,
      pageSize: 1,
      totalItems: 2,
      totalPages: 2,
    });

    // Household daily goal creation & active resolution
    const goalRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/goals`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { targetLitersPerDay: '450.000', effectiveFrom: '2026-12-01' },
    });
    expect(goalRes.statusCode).toBe(201);

    const listGoals = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/goals`,
      headers: { authorization: `Bearer ${tokenAMember}` },
    });
    expect(listGoals.statusCode).toBe(200);
    expect(listGoals.json().activeGoal.targetLitersPerDay).toBe('450.000');

    // Audit trail recorded critical mutations
    const auditRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/audit-logs?page=1&pageSize=20`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(auditRes.statusCode).toBe(200);
    const actions = (auditRes.json().data as Array<{ action: string }>).map((e) => e.action);
    expect(actions).toContain('HOUSEHOLD_CREATED');
    expect(actions).toContain('METER_CREATED');
    expect(actions).toContain('METER_READING_RESET_CONFIRMED');
    expect(actions).toContain('GOAL_CREATED');
  });

  it('D4: enforces cross-household BOLA/IDOR isolation (User B targeting Household A -> 403) and BFLA (MEMBER -> 403)', async () => {
    // User B (Household B owner) attempts every scoped route on Household A -> ALL 403
    const bolaRequests = [
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}` },
      {
        method: 'PATCH' as const,
        url: `/api/v1/households/${householdAId}`,
        payload: { name: 'Hacked' },
      },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/members` },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/invitations` },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/meters` },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/meters/${meterAId}` },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/readings` },
      {
        method: 'PATCH' as const,
        url: `/api/v1/households/${householdAId}/readings/${readingA1Id}`,
        payload: { notes: 'x' },
      },
      {
        method: 'DELETE' as const,
        url: `/api/v1/households/${householdAId}/readings/${readingA1Id}`,
      },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/goals` },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/audit-logs` },
    ];

    for (const req of bolaRequests) {
      const res = await app.inject({
        ...req,
        headers: { authorization: `Bearer ${tokenB}` },
      });
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    }

    // Household A MEMBER attempts OWNER-only mutations (BFLA) -> ALL 403
    const bflaRequests = [
      {
        method: 'PATCH' as const,
        url: `/api/v1/households/${householdAId}`,
        payload: { name: 'Member Edit' },
      },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/invitations` },
      {
        method: 'POST' as const,
        url: `/api/v1/households/${householdAId}/invitations`,
        payload: { role: 'OWNER' },
      },
      {
        method: 'POST' as const,
        url: `/api/v1/households/${householdAId}/meters`,
        payload: { name: 'M', sourceUnit: 'LITER' },
      },
      {
        method: 'DELETE' as const,
        url: `/api/v1/households/${householdAId}/readings/${readingA1Id}`,
      },
      {
        method: 'POST' as const,
        url: `/api/v1/households/${householdAId}/goals`,
        payload: { targetLitersPerDay: '999', effectiveFrom: '2026-12-09' },
      },
      { method: 'GET' as const, url: `/api/v1/households/${householdAId}/audit-logs` },
      {
        method: 'DELETE' as const,
        url: `/api/v1/households/${householdAId}/members/${ownerAMembershipId}`,
      },
    ];

    for (const req of bflaRequests) {
      const res = await app.inject({
        ...req,
        headers: { authorization: `Bearer ${tokenAMember}` },
      });
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    }

    // Confirm Household B still isolated cleanly for User B
    const hhBCheck = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdBId}/meters`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(hhBCheck.statusCode).toBe(200);
    expect(hhBCheck.json().data).toEqual([]);
  });

  it('D5 (Phase 7 Security Hardening): rejects invalid dates, excessive page, reading reset downgrade, non-pending revoke, and mismatched email invite', async () => {
    // SEC-MED-5: invalid calendar dates return 422 VALIDATION_ERROR (never 500)
    const badGoalDate = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/goals`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { targetLitersPerDay: '400', effectiveFrom: '2026-02-30' },
    });
    expect(badGoalDate.statusCode).toBe(422);

    const badAnalyticsDate = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/analytics?from=2026-99-99&to=2026-12-09`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(badAnalyticsDate.statusCode).toBe(422);

    // SEC-MED-4: excessive page param rejected with 422
    const badPage = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/readings?page=999999999`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(badPage.statusCode).toBe(422);

    // SEC-MED-3: PATCH reading preserves METER_REPLACED and blocks lowering a VALID reading below prior
    const r3 = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${meterAId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: '2026-12-03T07:00:00+07:00',
        rawValue: '0.650',
        rawUnit: 'CUBIC_METER',
      },
    });
    expect(r3.statusCode).toBe(201);
    const r3Id = r3.json().reading.id as string;

    const illegalLower = await app.inject({
      method: 'PATCH',
      url: `/api/v1/households/${householdAId}/readings/${r3Id}`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { rawValue: '0.100', correctionReason: 'Attempt lower below 0.250' },
    });
    expect(illegalLower.statusCode).toBe(422);
    expect(illegalLower.json().error.code).toBe('RESET_CONFIRMATION_REQUIRED');

    // SEC-HIGH-2 & SEC-LOW-5: Email-bound invitation rejects wrong user email (404) & revoking non-PENDING returns 409
    const boundInv = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/invitations`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { invitedEmail: 'only-intended@example.com', role: 'MEMBER' },
    });
    expect(boundInv.statusCode).toBe(201);
    const boundToken = boundInv.json().inviteToken as string;
    const boundInvId = boundInv.json().invitation.id as string;

    const wrongEmailAccept = await app.inject({
      method: 'POST',
      url: '/api/v1/invitations/accept',
      headers: { authorization: `Bearer ${tokenB}` }, // budi@example.com != only-intended@example.com
      payload: { token: boundToken },
    });
    expect(wrongEmailAccept.statusCode).toBe(404);

    const revokeOk = await app.inject({
      method: 'DELETE',
      url: `/api/v1/households/${householdAId}/invitations/${boundInvId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(revokeOk.statusCode).toBe(200);

    const revokeAgain = await app.inject({
      method: 'DELETE',
      url: `/api/v1/households/${householdAId}/invitations/${boundInvId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(revokeAgain.statusCode).toBe(409);
    expect(revokeAgain.json().error.code).toBe('INVITATION_NOT_PENDING');
  });
});
