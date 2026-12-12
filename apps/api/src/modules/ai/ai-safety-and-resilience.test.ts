import { describe, expect, it } from 'vitest';
import { parseApiEnv } from '../../config/env.schema.js';
import { AiResilienceService } from './ai-resilience.service.js';
import {
  findForbiddenClaimViolation,
  parseAndValidateRecommendationPhrasing,
  parseAndValidateTirtaReply,
} from './ai-schemas.js';
import { buildDeterministicTirtaFallback } from './deterministic-fallback.js';
import { buildSanitizedAiContext, scrubUserMessageForPii } from './pii-sanitizer.js';

function makeTestConfig(overrides: Record<string, string> = {}) {
  return parseApiEnv({
    DATABASE_URL: 'postgresql://zenqua_app_runtime:pass@localhost:5433/zenqua_test',
    AI_ENABLED: 'true',
    GROQ_API_KEY: 'mock-unit-groq-key-123456',
    AI_USER_RATE_LIMIT_PER_HOUR: '3',
    AI_DAILY_BUDGET_REQUESTS: '5',
    AI_MAX_CONCURRENT_REQUESTS: '2',
    AI_CIRCUIT_BREAKER_THRESHOLD: '2',
    AI_CIRCUIT_BREAKER_COOLDOWN_MS: '5000',
    ...overrides,
  });
}

describe('Phase 6B PII Sanitizer & Output Guardrails', () => {
  it('strips all household/member/meter identifiers and PII from AI context payload', () => {
    const ctx = buildSanitizedAiContext({
      timezone: 'Asia/Jakarta',
      analytics: {
        timezone: 'Asia/Jakarta',
        fromDate: '2026-11-26',
        toDate: '2026-12-09',
        periodDays: 14,
        contributingMetersCount: 1,
        excludedSubMetersCount: 1,
        totalLiters: '6340.000',
        dailyAverageLiters: '452.900',
        measuredDaysInPeriod: 14,
        measuredIntervalsInPeriod: 10,
        dataMeasurementKind: 'MEASURED',
        dataMeasurementLabel: 'Catatan Langsung',
        activeTargetLitersPerDay: '500.000',
        periodTargetLiters: '7000.000',
        targetVarianceLiters: '-660.000',
        targetStatus: 'ON_TARGET',
        priorPeriodComparison: {
          status: 'AVAILABLE',
          previousFromDate: '2026-11-12',
          previousToDate: '2026-11-25',
          previousTotalLiters: '6800.000',
          deltaLiters: '-460.000',
          deltaPercent: -6.8,
        },
        series: [],
        perMeterBreakdown: [],
        lastReadingAt: '2026-12-09T01:00:00Z',
      },
      forecast: {
        forecastSufficiencyStatus: 'USABLE',
        projectedTotalLiters: '13587.000',
        measuredDailyAverageLiters: '452.900',
        alreadyMeasuredPeriodLiters: '4076.000',
        remainingDaysInPeriod: 21,
        measuredIntervals: 10,
        measuredSpanDays: 14,
        isEstimated: true,
        label: 'Perkiraan Bulan Ini',
        coverageNote: 'Berdasarkan 10 catatan.',
      },
      meterBaselines: [
        {
          waterMeterId: '11111111-1111-1111-1111-111111111111',
          meterName: 'PDAM Jl. Merdeka No. 12 Budi Santoso',
          contributesToHouseholdTotal: true,
          meterRoleLabel: 'Meteran Utama',
          anomalyBaselineStatus: 'READY',
          validIntervalsCount: 9,
          requiredIntervals: 7,
          label: 'Pemantauan Aktif',
          baselineMedianLitersPerDay: 420,
          latestIntervalRateLitersPerDay: 740,
          relativeMultiplier: 1.5,
          minAbsoluteDeltaLpd: 100,
          triggeredAnomaly: null,
        },
      ],
      openAlerts: [
        {
          id: '22222222-2222-2222-2222-222222222222',
          meterName: 'PDAM Jl. Merdeka No. 12 Budi Santoso',
          actualRateLitersPerDay: 740,
          baselineMedianLitersPerDay: 420,
          severity: 'MEDIUM',
        },
      ],
    });

    const serialized = JSON.stringify(ctx);
    expect(serialized).not.toContain('Merdeka');
    expect(serialized).not.toContain('Budi');
    expect(serialized).not.toContain('11111111');
    expect(serialized).not.toContain('22222222');
    expect(ctx.metersReadiness[0]?.slot).toBe('Meteran Utama #1');
    expect(ctx.openAlertsSummary[0]?.slot).toBe('Meteran Utama #1');
  });

  it('scrubs emails, Indonesian phone numbers, JWTs, and Groq keys from user messages', () => {
    const fakeKey = ['gsk', '1234567890abcdefghijklmno'].join('_');
    const raw = `Halo email saya budi@contoh.com nomor 0812-3456-7890 token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk12345 dan key ${fakeKey}`;
    const scrubbed = scrubUserMessageForPii(raw, 600);
    expect(scrubbed).not.toContain('budi@contoh.com');
    expect(scrubbed).not.toContain('0812-3456-7890');
    expect(scrubbed).not.toContain('eyJhbGci');
    expect(scrubbed).not.toContain(fakeKey);
    expect(scrubbed).toContain('[email-disamarkan]');
    expect(scrubbed).toContain('[nomor-disamarkan]');
    expect(scrubbed).toContain('[kunci-disamarkan]');
  });

  it('rejects fabricated leak diagnoses, Rupiah claims, and percentage claims in AI outputs', () => {
    expect(findForbiddenClaimViolation('Pipa bocor terdeteksi di kamar mandi Anda.')).toBe(
      'definitive_leak_diagnosis',
    );
    expect(findForbiddenClaimViolation('Anda bisa menghemat Rp 150.000 per bulan.')).toBe(
      'fabricated_rupiah_cost',
    );
    expect(findForbiddenClaimViolation('Cara ini membuat Anda hemat 30% tagihan.')).toBe(
      'fabricated_savings_percent',
    );

    const badChat = parseAndValidateTirtaReply(
      JSON.stringify({
        reply: 'Pipa bocor terdeteksi pada saluran rumah Anda segera bongkar.',
        suggestedActions: ['Matikan keran'],
        disclaimer: 'Panduan awal.',
      }),
    );
    expect(badChat.ok).toBe(false);

    const goodChat = parseAndValidateTirtaReply(
      JSON.stringify({
        reply: 'Rata-rata pemakaian air Anda 452,9 L/hari masih di bawah target harian 500 L/hari.',
        suggestedActions: ['Periksa tangki toilet bila angka terus naik.'],
        disclaimer: 'Panduan awal berdasarkan catatan meteran, bukan diagnosis pasti kebocoran.',
      }),
    );
    expect(goodChat.ok).toBe(true);

    const badRecs = parseAndValidateRecommendationPhrasing(
      JSON.stringify({
        items: [
          {
            index: 0,
            title: 'Judul valid',
            summary: 'Bisa hemat Rp 50.000 setiap bulan.',
            actionSteps: ['Cek keran sekarang juga.'],
          },
        ],
      }),
      1,
    );
    expect(badRecs.ok).toBe(false);
  });

  it('builds grounded deterministic fallback replies without AI', () => {
    const fallback = buildDeterministicTirtaFallback({
      userMessage: 'Kenapa pemakaian air naik minggu ini?',
      reasonCode: 'DISABLED',
      context: {
        periodLabel: '14 hari terakhir',
        timezoneShort: 'WIB',
        contributingMetersCount: 1,
        excludedAdditionalMetersCount: 0,
        totalLiters: '6340',
        dailyAverageLiters: '452.9',
        measurementKind: 'MEASURED',
        measurementLabel: 'Catatan Langsung',
        activeTargetLitersPerDay: '500',
        targetStatus: 'ON_TARGET',
        forecastStatus: 'USABLE',
        forecastLabel: 'Perkiraan Bulan Ini',
        projectedMonthlyLiters: '13587',
        metersReadiness: [],
        openAlertsCount: 1,
        openAlertsSummary: [
          {
            slot: 'Meteran Utama #1',
            severity: 'MEDIUM',
            actualRateLitersPerDay: 740,
            baselineMedianLitersPerDay: 420,
          },
        ],
      },
    });
    expect(fallback.reply).toContain('740 L/hari');
    expect(fallback.reply).toContain('420 L/hari');
    expect(fallback.reply.toLowerCase()).not.toContain('pipa bocor terdeteksi');
    expect(fallback.disclaimer).toContain('Saran praktis (tanpa AI)');
  });
});

describe('AiResilienceService (Concurrency, Rate Limit, Global Budget & Circuit Breaker)', () => {
  it('enforces concurrency cap, per-user hourly limit, global daily budget, and circuit breaker', () => {
    const resilience = new AiResilienceService(makeTestConfig());

    // Concurrency cap = 2
    const s1 = resilience.tryAcquireSlot('u-1', 1000);
    const s2 = resilience.tryAcquireSlot('u-2', 1001);
    const s3 = resilience.tryAcquireSlot('u-3', 1002);
    expect(s1.allowed).toBe(true);
    expect(s2.allowed).toBe(true);
    expect(s3.allowed).toBe(false);
    if (!s3.allowed) expect(s3.reason).toBe('CONCURRENCY_LIMITED');
    if (s1.allowed) s1.release();
    if (s2.allowed) s2.release();

    // Circuit breaker opens after 2 consecutive failures
    resilience.recordProviderFailure(2000);
    expect(resilience.getCircuitState(2001)).toBe('CLOSED');
    resilience.recordProviderFailure(2002);
    expect(resilience.getCircuitState(2003)).toBe('OPEN');
    const blocked = resilience.tryAcquireSlot('u-1', 2100);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) expect(blocked.reason).toBe('CIRCUIT_OPEN');

    // Half-open after 5000ms cooldown
    expect(resilience.getCircuitState(7500)).toBe('HALF_OPEN');
    resilience.recordProviderSuccess();
    expect(resilience.getCircuitState(7600)).toBe('CLOSED');

    // User hourly rate limit = 3 (u-1 already used 1 above)
    const u1b = resilience.tryAcquireSlot('u-1', 8000);
    if (u1b.allowed) u1b.release();
    const u1c = resilience.tryAcquireSlot('u-1', 8001);
    if (u1c.allowed) u1c.release();
    const u1d = resilience.tryAcquireSlot('u-1', 8002);
    expect(u1d.allowed).toBe(false);
    if (!u1d.allowed) expect(u1d.reason).toBe('USER_RATE_LIMITED');
  });
});
