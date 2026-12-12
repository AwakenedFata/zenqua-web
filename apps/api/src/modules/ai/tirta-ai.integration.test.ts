import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { type AddressInfo } from 'node:net';
import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.factory.js';
import { parseApiEnv } from '../../config/env.schema.js';
import { AiResilienceService } from './ai-resilience.service.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

type GroqMockHandler = (
  req: IncomingMessage,
  body: Record<string, unknown>,
  res: ServerResponse,
) => void;

describe('Phase 6B Integration: Groq AI Gateway, Tirta AI Chat, Quotas, Fallback & BOLA/RLS Isolation', () => {
  let jwksServer: Server;
  let groqServer: Server;
  let app: NestFastifyApplication;
  let groqHandler: GroqMockHandler;
  let groqCallCount = 0;
  let lastGroqBody = '';

  type KeyLike = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
  let privateKey: KeyLike;

  const issuer = 'https://zenqua-phase6b.supabase.co/auth/v1';
  const userA = randomUUID();
  const userB = randomUUID();
  const userC = randomUUID(); // Co-member inside Household A

  let tokenA = '';
  let tokenB = '';
  let tokenC = '';
  let householdAId = '';
  let sessionAId = '';

  async function signUserJwt(sub: string, email: string): Promise<string> {
    return new SignJWT({ email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-p6b-key' })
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
    publicJwk.kid = 'zenqua-p6b-key';
    publicJwk.alg = 'ES256';
    publicJwk.use = 'sig';

    jwksServer = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ keys: [publicJwk] }));
    });
    await new Promise<void>((resolve) => jwksServer.listen(0, '127.0.0.1', resolve));
    const jwksPort = (jwksServer.address() as AddressInfo).port;

    groqHandler = (_req, _body, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{}');
    };

    groqServer = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        groqCallCount += 1;
        lastGroqBody = raw;
        let parsed: Record<string, unknown> = {};
        try {
          parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        } catch {
          parsed = {};
        }
        groqHandler(req, parsed, res);
      });
    });
    await new Promise<void>((resolve) => groqServer.listen(0, '127.0.0.1', resolve));
    const groqPort = (groqServer.address() as AddressInfo).port;

    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
      SUPABASE_JWT_ISSUER: issuer,
      SUPABASE_JWKS_URL: `http://127.0.0.1:${jwksPort}/.well-known/jwks.json`,
      SUPABASE_JWT_AUDIENCE: 'authenticated',
      AI_ENABLED: 'true',
      GROQ_API_KEY: 'mock-phase6b-integration-key-123456',
      GROQ_BASE_URL: `http://127.0.0.1:${groqPort}`,
      GROQ_MODEL: 'openai/gpt-oss-20b',
      AI_TIMEOUT_MS: '1000',
      AI_HOUSEHOLD_DAILY_BUDGET: '2',
      AI_USER_RATE_LIMIT_PER_HOUR: '10',
      AI_DAILY_BUDGET_REQUESTS: '50',
      AI_CIRCUIT_BREAKER_THRESHOLD: '5',
    });

    app = await createApp(config);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    tokenA = await signUserJwt(userA, 'rahasia-sari-p6b@example.com');
    tokenB = await signUserJwt(userB, 'intruder-b@example.com');
    tokenC = await signUserJwt(userC, 'comember-c@example.com');

    // Provision Household A with sensitive name to prove PII stripping before Groq call
    const hhA = await app.inject({
      method: 'POST',
      url: '/api/v1/households',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Rumah Rahasia Jl. Sudirman 99', timezone: 'Asia/Jakarta' },
    });
    expect(hhA.statusCode).toBe(201);
    householdAId = hhA.json().household.id;

    // Invite & accept co-member User C into Household A
    const inv = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/invitations`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { role: 'MEMBER' },
    });
    expect(inv.statusCode).toBe(201);
    const accept = await app.inject({
      method: 'POST',
      url: '/api/v1/invitations/accept',
      headers: { authorization: `Bearer ${tokenC}` },
      payload: { token: inv.json().inviteToken },
    });
    expect(accept.statusCode).toBe(200);

    // Add one meter to Household A
    const m = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'PDAM Pribadi Ibu Sari',
        locationLabel: 'Garasi Belakang',
        sourceUnit: 'CUBIC_METER',
        contributesToHouseholdTotal: true,
      },
    });
    expect(m.statusCode).toBe(201);
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
    await new Promise<void>((resolve) => groqServer.close(() => resolve()));
  });

  it('P6B-1: runs Tirta AI chat end-to-end with strict PII stripping, AiUsageLog persistence, and live quota status', async () => {
    groqCallCount = 0;
    groqHandler = (_req, _body, res) => {
      res.writeHead(200, {
        'content-type': 'application/json',
        'x-ratelimit-limit-requests': '1000',
        'x-ratelimit-remaining-requests': '998',
      });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply:
                    'Saat ini meteran rumah Anda baru aktif dan belum memiliki cukup catatan untuk rata-rata harian.',
                  suggestedActions: [
                    'Catat angka meteran hari ini dan besok agar ringkasan harian muncul.',
                  ],
                  disclaimer: 'Panduan awal berdasarkan catatan meteran air Anda.',
                }),
              },
            },
          ],
          usage: { prompt_tokens: 210, completion_tokens: 68 },
        }),
      );
    };

    const createRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/chat/sessions`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {},
    });
    expect(createRes.statusCode).toBe(201);
    sessionAId = createRes.json().session.id;

    const sendRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        content:
          'Halo Tirta AI, email saya rahasia-sari-p6b@example.com dan WA 081234567890. Bagaimana pemakaian air rumah saya?',
      },
    });
    expect(sendRes.statusCode).toBe(201);
    const body = sendRes.json();
    expect(body.aiMeta.status).toBe('SUCCESS');
    expect(body.aiMeta.fallbackUsed).toBe(false);
    expect(body.aiMeta.promptTokens).toBe(210);
    expect(body.aiMeta.completionTokens).toBe(68);
    expect(body.quota.householdDaily.used).toBe(1);
    expect(body.quota.householdDaily.limit).toBe(2);
    expect(body.quota.householdDaily.remaining).toBe(1);
    expect(groqCallCount).toBe(1);

    // Strictly verify ZERO PII leaked to upstream Groq
    expect(lastGroqBody).not.toContain('Sudirman');
    expect(lastGroqBody).not.toContain('Ibu Sari');
    expect(lastGroqBody).not.toContain('Garasi Belakang');
    expect(lastGroqBody).not.toContain('rahasia-sari-p6b@example.com');
    expect(lastGroqBody).not.toContain('081234567890');
    expect(lastGroqBody).toContain('[email-disamarkan]');
    expect(lastGroqBody).toContain('[nomor-disamarkan]');

    // Verify quota endpoint matches Screen 18 Efisiensi & AI
    const quotaRes = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/quota-status?householdId=${householdAId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(quotaRes.statusCode).toBe(200);
    expect(quotaRes.json().activeMode).toBe('GROQ_ACTIVE');
    expect(quotaRes.json().householdDaily.used).toBe(1);
    expect(quotaRes.json().recentHouseholdStats.totalTokensLast24h).toBe(278);
  });

  it('P6B-2: falls back deterministically on Groq 429 Retry-After while keeping core endpoints 200 OK', async () => {
    groqCallCount = 0;
    groqHandler = (_req, _body, res) => {
      res.writeHead(429, { 'content-type': 'application/json', 'retry-after': '55' });
      res.end(JSON.stringify({ error: { message: 'Rate limited' } }));
    };

    const sendRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { content: 'Kenapa grafik belum muncul?' },
    });
    expect(sendRes.statusCode).toBe(201);
    const body = sendRes.json();
    expect(body.aiMeta.status).toBe('PROVIDER_RATE_LIMITED');
    expect(body.aiMeta.fallbackUsed).toBe(true);
    expect(body.aiMeta.retryAfterSeconds).toBe(55);
    expect(body.assistantMessage.fallbackUsed).toBe(true);
    expect(body.assistantMessage.content).toContain('Saran praktis (tanpa AI)');

    // Core non-AI dashboard remains 100% operational
    const dashRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/dashboard`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(dashRes.statusCode).toBe(200);
  });

  it('P6B-3: enriches recommendations on explicit refresh with AI cache & enforces household daily budget fallback', async () => {
    app.get(AiResilienceService).reset();
    groqCallCount = 0;

    // First refresh uses remaining 2nd household daily quota (used becomes 2/2)
    groqHandler = (_req, body, res) => {
      const userMsg = (body.messages as Array<{ content: string }>)[1]?.content ?? '{}';
      const parsed = JSON.parse(userMsg) as { kandidat: Array<{ index: number; title: string }> };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: parsed.kandidat.map((k) => ({
                    index: k.index,
                    title: `${k.title} (Versi Ringkas)`,
                    summary: 'Langkah mudah dari catatan meteran rumah Anda untuk menghemat air.',
                    actionSteps: ['Catat angka meteran secara berkala di jam yang sama.'],
                  })),
                }),
              },
            },
          ],
          usage: { prompt_tokens: 150, completion_tokens: 80 },
        }),
      );
    };

    const refreshRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/recommendations/refresh`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(refreshRes.statusCode).toBe(200);
    expect(refreshRes.json().sourceMode).toBe('AI_ASSISTED');
    expect(refreshRes.json().sourceTag).toBe('Disusun dengan Tirta AI');
    expect(refreshRes.json().recommendations[0].source).toBe('AI_ENRICHED');
    expect(groqCallCount).toBe(1);

    // SEC-HIGH-1: Strictly verify ZERO custom meter names or PII leaked to Groq in phraseRecommendations
    expect(lastGroqBody).not.toContain('PDAM Pribadi Ibu Sari');
    expect(lastGroqBody).not.toContain('Ibu Sari');
    expect(lastGroqBody).not.toContain('Sudirman');
    expect(lastGroqBody).not.toContain('Garasi Belakang');

    // Verify public /ai/quota-status omits cross-tenant globalDaily/providerRateLimits (SEC-LOW-4)
    const quotaAfter = await app.inject({
      method: 'GET',
      url: `/api/v1/ai/quota-status?householdId=${householdAId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(quotaAfter.statusCode).toBe(200);
    expect(quotaAfter.json().globalDaily).toBeUndefined();
    expect(quotaAfter.json().providerRateLimits).toBeUndefined();

    // Subsequent GET /recommendations hits cache with 0 extra Groq calls
    const getRecs = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/recommendations`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(getRecs.statusCode).toBe(200);
    expect(getRecs.json().cacheHit).toBe(true);
    expect(getRecs.json().sourceMode).toBe('AI_ASSISTED');
    expect(groqCallCount).toBe(1);

    // Household daily budget is now 2/2 -> next chat message triggers deterministic fallback with 0 Groq calls
    const overBudget = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { content: 'Saran hemat air lainnya?' },
    });
    expect(overBudget.statusCode).toBe(201);
    expect(overBudget.json().aiMeta.status).toBe('HOUSEHOLD_BUDGET_EXCEEDED');
    expect(overBudget.json().aiMeta.fallbackUsed).toBe(true);
    expect(groqCallCount).toBe(1);
  });

  it('P6B-4: enforces cross-household BOLA/IDOR (403) and intra-household private session isolation (404)', async () => {
    // Non-member User B attempts all 6 AI endpoints against Household A -> 403
    const probes: Array<{ method: 'GET' | 'POST' | 'DELETE'; url: string; payload?: object }> = [
      { method: 'GET', url: `/api/v1/ai/quota-status?householdId=${householdAId}` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/chat/sessions` },
      { method: 'POST', url: `/api/v1/households/${householdAId}/chat/sessions`, payload: {} },
      {
        method: 'GET',
        url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
      },
      {
        method: 'POST',
        url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
        payload: { content: 'hack' },
      },
      {
        method: 'DELETE',
        url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}`,
      },
    ];
    for (const p of probes) {
      const r = await app.inject({
        method: p.method,
        url: p.url,
        headers: { authorization: `Bearer ${tokenB}` },
        payload: p.payload,
      });
      expect(r.statusCode).toBe(403);
    }

    // Co-member User C inside Household A cannot read, message, or delete User A's private session -> 404
    const cRead = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}/messages`,
      headers: { authorization: `Bearer ${tokenC}` },
    });
    expect(cRead.statusCode).toBe(404);

    const cDel = await app.inject({
      method: 'DELETE',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}`,
      headers: { authorization: `Bearer ${tokenC}` },
    });
    expect(cDel.statusCode).toBe(404);

    // Owner User A can delete their own session cleanly
    const aDel = await app.inject({
      method: 'DELETE',
      url: `/api/v1/households/${householdAId}/chat/sessions/${sessionAId}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(aDel.statusCode).toBe(200);
    expect(aDel.json().deleted).toBe(true);
  });
});
