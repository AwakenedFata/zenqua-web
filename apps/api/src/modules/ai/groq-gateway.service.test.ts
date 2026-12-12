import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { type AddressInfo } from 'node:net';
import pino from 'pino';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseApiEnv } from '../../config/env.schema.js';
import { AiResilienceService } from './ai-resilience.service.js';
import { GroqGatewayService } from './groq-gateway.service.js';
import { type SanitizedAiHouseholdContext } from './pii-sanitizer.js';

type MockHandler = (
  req: IncomingMessage,
  body: Record<string, unknown>,
  res: ServerResponse,
) => void;

const SAMPLE_CONTEXT: SanitizedAiHouseholdContext = {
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
  openAlertsCount: 0,
  openAlertsSummary: [],
};

describe('GroqGatewayService Failure Modes & Structured Output Validation', () => {
  let server: http.Server;
  let baseUrl = '';
  let currentHandler: MockHandler;
  let callCount = 0;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        callCount += 1;
        let parsed: Record<string, unknown> = {};
        try {
          parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        } catch {
          parsed = {};
        }
        currentHandler(req, parsed, res);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    callCount = 0;
  });

  function makeGateway(overrides: Record<string, string> = {}) {
    const config = parseApiEnv({
      DATABASE_URL: 'postgresql://zenqua_app_runtime:pass@localhost:5433/zenqua_test',
      AI_ENABLED: 'true',
      GROQ_API_KEY: 'mock-gateway-key-never-logged-123456',
      GROQ_BASE_URL: baseUrl,
      GROQ_MODEL: 'openai/gpt-oss-20b',
      AI_TIMEOUT_MS: '600',
      AI_CIRCUIT_BREAKER_THRESHOLD: '3',
      ...overrides,
    });
    const resilience = new AiResilienceService(config);
    const logger = pino({ level: 'silent' });
    return { gateway: new GroqGatewayService(config, resilience, logger), resilience };
  }

  it('returns DISABLED with 0 upstream HTTP calls when AI_ENABLED=false', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(200);
      res.end('{}');
    };
    const { gateway } = makeGateway({ AI_ENABLED: 'false' });
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-disabled',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Ringkas pemakaian air saya.',
    });
    expect(out.ok).toBe(false);
    expect(out.status).toBe('DISABLED');
    expect(out.fallbackUsed).toBe(true);
    expect(callCount).toBe(0);
  });

  it('succeeds on valid strict JSON schema output and passes reasoning_effort=low for gpt-oss', async () => {
    let observedBody: Record<string, unknown> = {};
    currentHandler = (_req, body, res) => {
      observedBody = body;
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'x-ratelimit-limit-requests': '1000',
        'x-ratelimit-remaining-requests': '999',
        'x-ratelimit-limit-tokens': '250000',
        'x-ratelimit-remaining-tokens': '249500',
      });
      res.end(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: 'Pemakaian rata-rata Anda 452,9 L/hari sudah sesuai target 500 L/hari.',
                  suggestedActions: ['Pertahankan pencatatan rutin setiap hari.'],
                  disclaimer: 'Panduan awal berdasarkan catatan meteran air Anda.',
                }),
              },
            },
          ],
          usage: { prompt_tokens: 180, completion_tokens: 65 },
        }),
      );
    };

    const { gateway, resilience } = makeGateway();
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-ok',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Bagaimana kondisi air rumah saya?',
    });

    expect(out.ok).toBe(true);
    expect(out.status).toBe('SUCCESS');
    expect(out.fallbackUsed).toBe(false);
    expect(out.promptTokens).toBe(180);
    expect(out.completionTokens).toBe(65);
    expect(observedBody.reasoning_effort).toBe('low');
    expect(resilience.getLastProviderRateLimits()?.remainingRequests).toBe(999);
    expect(callCount).toBe(1);
  });

  it('honors HTTP 429 Retry-After without retry storm and falls back immediately', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '42' });
      res.end(JSON.stringify({ error: { message: 'Rate limit exceeded' } }));
    };

    const { gateway } = makeGateway();
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-429',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Tips hemat air?',
    });

    expect(out.ok).toBe(false);
    expect(out.status).toBe('PROVIDER_RATE_LIMITED');
    expect(out.retryAfterSeconds).toBe(42);
    expect(out.fallbackUsed).toBe(true);
    expect(callCount).toBe(1);
  });

  it('handles upstream timeout cleanly and falls back', async () => {
    currentHandler = (_req, _body, res) => {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200);
          res.end('{}');
        }
      }, 1200);
    };

    const { gateway } = makeGateway({ AI_TIMEOUT_MS: '500' });
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-timeout',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Bagaimana pemakaian minggu ini?',
    });

    expect(out.ok).toBe(false);
    expect(out.status).toBe('TIMEOUT');
    expect(out.fallbackUsed).toBe(true);
    expect(callCount).toBe(1);
  });

  it('retries 5xx once (bounded) then falls back cleanly', async () => {
    currentHandler = (_req, _body, res) => {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Service unavailable' } }));
    };

    const { gateway } = makeGateway();
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-5xx',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Tips hemat air?',
    });

    expect(out.ok).toBe(false);
    expect(out.status).toBe('PROVIDER_ERROR');
    expect(out.fallbackUsed).toBe(true);
    expect(callCount).toBe(2);
  });

  it('performs bounded single correction retry on invalid JSON and recovers or falls back', async () => {
    // 1st attempt invalid JSON, 2nd attempt valid JSON -> recovers cleanly
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (callCount === 1) {
        res.end(JSON.stringify({ choices: [{ message: { content: 'NOT VALID JSON {{' } }] }));
      } else {
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Pemakaian air Anda tercatat 6.340 L dalam 14 hari terakhir.',
                    suggestedActions: ['Cek keran secara rutin.'],
                    disclaimer: 'Panduan awal berdasarkan catatan meteran.',
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 120, completion_tokens: 45 },
          }),
        );
      }
    };

    const { gateway } = makeGateway();
    const recovered = await gateway.generateTirtaChatReply({
      userId: 'u-1',
      requestId: 'req-recover',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Ringkas data air.',
    });
    expect(recovered.ok).toBe(true);
    expect(callCount).toBe(2);

    // If BOTH attempts emit invalid JSON -> bounded at 2 calls, returns INVALID_OUTPUT fallback
    callCount = 0;
    currentHandler = (_req, _body, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'broken' } }] }));
    };
    const failed = await gateway.generateTirtaChatReply({
      userId: 'u-2',
      requestId: 'req-bad-twice',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Ringkas data air.',
    });
    expect(failed.ok).toBe(false);
    expect(failed.status).toBe('INVALID_OUTPUT');
    expect(failed.fallbackUsed).toBe(true);
    expect(callCount).toBe(2);
  });

  it('recovers from Groq HTTP 400 json_validate_failed with a single bounded correction retry', async () => {
    currentHandler = (_req, _body, res) => {
      if (callCount === 1) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              message: 'Generated JSON does not match the expected schema',
              type: 'invalid_request_error',
              code: 'json_validate_failed',
            },
          }),
        );
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Pemakaian air Anda rata-rata 452 L/hari dalam 14 hari terakhir.',
                    suggestedActions: ['Periksa keran dan tangki toilet secara berkala.'],
                    disclaimer: 'Panduan awal berdasarkan catatan meteran, bukan diagnosis pasti.',
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 180, completion_tokens: 62 },
          }),
        );
      }
    };

    const { gateway } = makeGateway();
    const out = await gateway.generateTirtaChatReply({
      userId: 'u-400',
      requestId: 'req-400-recover',
      context: SAMPLE_CONTEXT,
      history: [],
      userMessage: 'Ringkas data air minggu ini.',
    });

    expect(out.ok).toBe(true);
    expect(out.status).toBe('SUCCESS');
    expect(out.fallbackUsed).toBe(false);
    expect(out.promptTokens).toBe(180);
    expect(out.completionTokens).toBe(62);
    expect(callCount).toBe(2);
  });
});
