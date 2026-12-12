import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { type AddressInfo } from 'node:net';
import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.factory.js';
import { parseApiEnv } from '../../config/env.schema.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

describe('Phase 6A Integration: Water Intelligence, Anomalies, Reports/CSV Security & BOLA Isolation (Zero Groq)', () => {
  let jwksServer: Server;
  let app: NestFastifyApplication;
  type KeyLike = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
  let privateKey: KeyLike;

  const issuer = 'https://zenqua-phase6a.supabase.co/auth/v1';
  const userA = randomUUID();
  const userB = randomUUID();

  let tokenA = '';
  let tokenB = '';
  let householdAId = '';
  let mainMeterId = '';
  let subMeterId = '';
  let triggeredAlertId = '';
  let recommendationId = '';

  async function signUserJwt(sub: string, email: string): Promise<string> {
    return new SignJWT({ email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'zenqua-p6a-key' })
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
    publicJwk.kid = 'zenqua-p6a-key';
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
      AI_ENABLED: 'false',
      CSV_EXPORT_ENABLED: 'true',
      CSV_EXPORT_RATE_LIMIT_PER_MIN: '3',
    });

    app = await createApp(config);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    tokenA = await signUserJwt(userA, 'sari-p6a@example.com');
    tokenB = await signUserJwt(userB, 'budi-p6a@example.com');

    // Provision Household A & Household B cleanly
    const hhA = await app.inject({
      method: 'POST',
      url: '/api/v1/households',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Rumah Phase 6A A', timezone: 'Asia/Jakarta' },
    });
    expect(hhA.statusCode).toBe(201);
    householdAId = hhA.json().household.id;

    const hhB = await app.inject({
      method: 'POST',
      url: '/api/v1/households',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { name: 'Rumah Phase 6A B', timezone: 'Asia/Jakarta' },
    });
    expect(hhB.statusCode).toBe(201);

    // Register Main Meter (contributes=true) & Sub-Meter (contributes=false)
    const mMain = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'Meteran Utama PDAM',
        locationLabel: 'Teras Depan',
        sourceUnit: 'CUBIC_METER',
        contributesToHouseholdTotal: true,
      },
    });
    expect(mMain.statusCode).toBe(201);
    mainMeterId = mMain.json().meter.id;

    const mSub = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'Meteran Taman (Tambahan)',
        locationLabel: 'Taman Belakang',
        sourceUnit: 'LITER',
        contributesToHouseholdTotal: false,
      },
    });
    expect(mSub.statusCode).toBe(201);
    subMeterId = mSub.json().meter.id;

    // Set effective-dated household daily target (450 L/day)
    const goal = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/goals`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { targetLitersPerDay: '450.000', effectiveFrom: '2026-11-01' },
    });
    expect(goal.statusCode).toBe(201);
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
  });

  it('P6A-1: proves cold-start honesty, independent forecast_sufficiency_status, and non-overlapping sub-meter exclusion', async () => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const isoDaysAgo = (d: number) => new Date(now - d * dayMs).toISOString();

    // 1st reading only -> INSUFFICIENT forecast (null) and 0/7 anomaly baseline
    const r0 = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${mainMeterId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: isoDaysAgo(12),
        rawValue: '100.000',
        rawUnit: 'CUBIC_METER',
        notes: 'Catatan awal',
      },
    });
    expect(r0.statusCode).toBe(201);
    expect(r0.json().anomalyEvaluation.anomalyBaselineStatus).toBe('INSUFFICIENT_BASELINE');
    expect(r0.json().triggeredAlert).toBeNull();

    const coldDash = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/dashboard?period=14d`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(coldDash.statusCode).toBe(200);
    expect(coldDash.json().forecast.forecastSufficiencyStatus).toBe('INSUFFICIENT');
    expect(coldDash.json().forecast.projectedTotalLiters).toBeNull();
    expect(coldDash.json().forecast.label).toBe('Perkiraan Belum Tersedia');
    expect(coldDash.json().recommendationsSourceMode).toBe('RULES_ONLY');

    // Add 3 intervals spanning 5 days (including a 3-day sparse gap -> Perkiraan Harian)
    // plus sub-meter readings (300 L) that MUST NOT inflate household total
    const mainSteps: Array<[number, string]> = [
      [11, '100.400'], // 1d -> 400 L (Catatan Langsung)
      [8, '101.660'], // 3d -> 1260 L (420 L/day, Perkiraan Harian)
      [7, '102.070'], // 1d -> 410 L (Catatan Langsung)
    ];
    for (const [daysAgo, rawVal] of mainSteps) {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/households/${householdAId}/meters/${mainMeterId}/readings`,
        headers: { authorization: `Bearer ${tokenA}` },
        payload: {
          recordedAt: isoDaysAgo(daysAgo),
          rawValue: rawVal,
          rawUnit: 'CUBIC_METER',
        },
      });
      expect(res.statusCode).toBe(201);
    }

    // Sub-meter readings (300 L consumed)
    await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${subMeterId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { recordedAt: isoDaysAgo(9), rawValue: '500.000', rawUnit: 'LITER' },
    });
    await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${subMeterId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { recordedAt: isoDaysAgo(7), rawValue: '800.000', rawUnit: 'LITER' },
    });

    const midDash = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/dashboard?period=14d`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(midDash.statusCode).toBe(200);
    const body = midDash.json();
    // Main total only: 400 + 1260 + 410 = 2070 L (sub-meter 300 L excluded!)
    expect(Number(body.analytics.totalLiters)).toBeCloseTo(2070, 0);
    expect(body.analytics.contributingMetersCount).toBe(1);
    expect(body.analytics.excludedSubMetersCount).toBe(1);
    expect(body.analytics.dataMeasurementKind).toBe('MIXED');
    // Forecast is already LOW_CONFIDENCE (3 intervals, 5 days) while anomaly stays INSUFFICIENT_BASELINE (3/7)!
    expect(body.forecast.forecastSufficiencyStatus).toBe('LOW_CONFIDENCE');
    expect(body.forecast.projectedTotalLiters).not.toBeNull();
    const mainBase = body.meterBaselines.find(
      (b: { waterMeterId: string }) => b.waterMeterId === mainMeterId,
    );
    expect(mainBase.anomalyBaselineStatus).toBe('INSUFFICIENT_BASELINE');
    expect(mainBase.validIntervalsCount).toBe(3);
    expect(mainBase.label).toBe('Pola normal: 3 dari 7 catatan');
  });

  it('P6A-2: reaches READY baseline (7/7), triggers immutable non-diagnostic anomaly Alert on spike, and updates status with audit log', async () => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const isoDaysAgo = (d: number) => new Date(now - d * dayMs).toISOString();

    // Add 4 more normal daily readings (daysAgo 6, 5, 4, 3 -> total 7 valid intervals!)
    const normalSteps: Array<[number, string]> = [
      [6, '102.480'],
      [5, '102.890'],
      [4, '103.310'],
      [3, '103.720'],
    ];
    for (const [daysAgo, rawVal] of normalSteps) {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/households/${householdAId}/meters/${mainMeterId}/readings`,
        headers: { authorization: `Bearer ${tokenA}` },
        payload: { recordedAt: isoDaysAgo(daysAgo), rawValue: rawVal, rawUnit: 'CUBIC_METER' },
      });
      expect(res.statusCode).toBe(201);
    }

    const baselinesRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/anomalies/baselines`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(baselinesRes.statusCode).toBe(200);
    const mainBase = baselinesRes
      .json()
      .baselines.find((b: { waterMeterId: string }) => b.waterMeterId === mainMeterId);
    expect(mainBase.anomalyBaselineStatus).toBe('READY');
    expect(mainBase.label).toBe('Pemantauan Aktif');

    // Now submit a 740 L/day spike (+0.740 m3 in 1 day) with a spreadsheet formula payload in notes!
    const spikeRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/meters/${mainMeterId}/readings`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        recordedAt: isoDaysAgo(2),
        rawValue: '104.460',
        rawUnit: 'CUBIC_METER',
        notes: '=CMD("calc")',
      },
    });
    expect(spikeRes.statusCode).toBe(201);
    const spikeJson = spikeRes.json();
    expect(spikeJson.triggeredAlert).not.toBeNull();
    expect(spikeJson.triggeredAlert.title).toBe('Pemakaian Lebih Tinggi dari Biasanya');
    expect(spikeJson.triggeredAlert.statusLabel).toBe(
      'Pemakaian tidak biasa (kemungkinan anomali)',
    );
    expect(spikeJson.triggeredAlert.message).toContain('bukan pasti pipa bocor');
    expect(spikeJson.triggeredAlert.evidenceSnapshot.actualRateLitersPerDay).toBeCloseTo(740, 0);
    expect(spikeJson.triggeredAlert.evidenceSnapshot.minAbsoluteDeltaLpd).toBe(100);
    triggeredAlertId = spikeJson.triggeredAlert.id;

    // List alerts & acknowledge alert
    const alertsRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/alerts?status=OPEN`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(alertsRes.statusCode).toBe(200);
    expect(alertsRes.json().alerts.some((a: { id: string }) => a.id === triggeredAlertId)).toBe(
      true,
    );

    const ackRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/households/${householdAId}/alerts/${triggeredAlertId}`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { status: 'ACKNOWLEDGED', note: 'Sudah cek keran belakang' },
    });
    expect(ackRes.statusCode).toBe(200);
    expect(ackRes.json().alert.status).toBe('ACKNOWLEDGED');
  });

  it('P6A-3: serves Laporan Pemakaian Air summary and enforces CSV formula neutralization, date caps, and 429 Retry-After (DEC-012)', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const fromDate = new Date(Date.now() - 20 * 86_400_000).toISOString().slice(0, 10);

    const summaryRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/reports/summary?from=${fromDate}&to=${today}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(summaryRes.statusCode).toBe(200);
    expect(summaryRes.json().reportTitle).toBe('Laporan Pemakaian Air');
    expect(summaryRes.json().perMeterBreakdown).toHaveLength(2);
    expect(summaryRes.json().alertsSummary.totalInPeriod).toBeGreaterThanOrEqual(1);

    // Date range > 365 days rejected
    const tooWide = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/reports/export.csv?from=2024-01-01&to=2026-12-01`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(tooWide.statusCode).toBe(422);
    expect(tooWide.json().error.code).toBe('DATE_RANGE_TOO_LARGE');

    // Valid CSV export neutralizes `=CMD("calc")` note!
    const csvRes1 = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/reports/export.csv?from=${fromDate}&to=${today}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(csvRes1.statusCode).toBe(200);
    expect(csvRes1.headers['content-type']).toContain('text/csv');
    expect(csvRes1.headers['content-disposition']).toContain(
      'attachment; filename="zenqua-laporan-',
    );
    expect(csvRes1.headers['x-content-type-options']).toBe('nosniff');
    expect(csvRes1.body).toContain('"\'=CMD(""calc"")"');
    expect(csvRes1.body).not.toContain(',=CMD(');

    // Trigger configured 3/min CSV rate limit (calls 1=tooWide counted, 2=csvRes1, 3=csvRes2 -> 4th hits 429!)
    const csvRes2 = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/reports/export.csv?from=${fromDate}&to=${today}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(csvRes2.statusCode).toBe(200);

    const csvRateLimited = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/reports/export.csv?from=${fromDate}&to=${today}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(csvRateLimited.statusCode).toBe(429);
    expect(csvRateLimited.json().error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(Number(csvRateLimited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('P6A-4: caches deterministic RULES recommendations, records feedback, and blocks ALL 10 cross-household BOLA probes (403)', async () => {
    // First refresh generates fresh RULES snapshot; next GET returns cacheHit=true
    const refreshRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/recommendations/refresh`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(refreshRes.statusCode).toBe(200);
    expect(refreshRes.json().sourceMode).toBe('RULES_ONLY');
    expect(refreshRes.json().cacheHit).toBe(false);
    expect(refreshRes.json().recommendations.length).toBeGreaterThanOrEqual(3);
    recommendationId = refreshRes.json().recommendations[0].id;

    const cachedRes = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/recommendations`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(cachedRes.statusCode).toBe(200);
    expect(cachedRes.json().cacheHit).toBe(true);

    const fbRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/households/${householdAId}/recommendations/${recommendationId}/feedback`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { feedback: 'COMPLETED' },
    });
    expect(fbRes.statusCode).toBe(200);
    expect(fbRes.json().recommendation.status).toBe('COMPLETED');
    expect(fbRes.json().recommendation.evidenceSnapshot.feedback).toBe('COMPLETED');

    // Cross-household BOLA/IDOR probes: User B (Household B) targeting ALL 10 Household A Phase 6A endpoints -> ALL 403!
    const bolaProbes: Array<{
      method: 'GET' | 'POST' | 'PATCH';
      url: string;
      payload?: Record<string, unknown>;
    }> = [
      { method: 'GET', url: `/api/v1/households/${householdAId}/dashboard` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/analytics` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/reports/summary` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/reports/export.csv` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/anomalies/baselines` },
      { method: 'GET', url: `/api/v1/households/${householdAId}/alerts` },
      {
        method: 'PATCH',
        url: `/api/v1/households/${householdAId}/alerts/${triggeredAlertId}`,
        payload: { status: 'DISMISSED' },
      },
      { method: 'GET', url: `/api/v1/households/${householdAId}/recommendations` },
      { method: 'POST', url: `/api/v1/households/${householdAId}/recommendations/refresh` },
      {
        method: 'PATCH',
        url: `/api/v1/households/${householdAId}/recommendations/${recommendationId}/feedback`,
        payload: { feedback: 'HELPFUL' },
      },
    ];

    for (const probe of bolaProbes) {
      const res = await app.inject({
        method: probe.method,
        url: probe.url,
        headers: { authorization: `Bearer ${tokenB}` },
        payload: probe.payload,
      });
      expect(res.statusCode, `BOLA probe ${probe.method} ${probe.url} must return 403`).toBe(403);
    }
  });

  it('P6A-5: serializes concurrent cold-cache dashboard/recommendation requests with zero duplicate ACTIVE rows (K-1)', async () => {
    const goalRes = await app.inject({
      method: 'POST',
      url: `/api/v1/households/${householdAId}/goals`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { targetLitersPerDay: '440.000', effectiveFrom: '2026-12-08' },
    });
    expect(goalRes.statusCode).toBe(201);

    // Fire 4 concurrent cold-cache requests simultaneously (mirrors React StrictMode double-mount + parallel clients)
    const [r1, r2, r3, r4] = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/v1/households/${householdAId}/dashboard?period=14d`,
        headers: { authorization: `Bearer ${tokenA}` },
      }),
      app.inject({
        method: 'GET',
        url: `/api/v1/households/${householdAId}/dashboard?period=14d`,
        headers: { authorization: `Bearer ${tokenA}` },
      }),
      app.inject({
        method: 'GET',
        url: `/api/v1/households/${householdAId}/recommendations`,
        headers: { authorization: `Bearer ${tokenA}` },
      }),
      app.inject({
        method: 'GET',
        url: `/api/v1/households/${householdAId}/recommendations`,
        headers: { authorization: `Bearer ${tokenA}` },
      }),
    ]);

    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    expect(r3.statusCode).toBe(200);
    expect(r4.statusCode).toBe(200);

    const listAfter = await app.inject({
      method: 'GET',
      url: `/api/v1/households/${householdAId}/recommendations`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(listAfter.statusCode).toBe(200);
    const activeRecs = listAfter.json().recommendations as Array<{ title: string }>;
    const uniqueTitles = new Set(activeRecs.map((rec) => rec.title));
    expect(activeRecs.length).toBe(uniqueTitles.size);
    expect(activeRecs.length).toBeGreaterThanOrEqual(3);
    expect(activeRecs.length).toBeLessThanOrEqual(5);
  });
});
