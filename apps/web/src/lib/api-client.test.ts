import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, mapApiErrorToIndonesian, ZenQuaApiClient } from './api-client';

describe('ZenQuaApiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Bearer token and parses JSON responses', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          profile: { userId: 'u-1', displayName: 'Sari', preferredUnit: 'LITER' },
          households: [],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );

    const client = new ZenQuaApiClient(() => 'tok-123', 'http://localhost:4000/api/v1');
    const me = await client.getMe();
    expect(me.profile.displayName).toBe('Sari');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/v1/me',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer tok-123',
        }),
      }),
    );
  });

  it('captures Retry-After and canonical error code on HTTP 429 CSV export', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests',
            requestId: 'req-429',
            timestamp: '2026-12-09T00:00:00.000Z',
          },
        }),
        {
          status: 429,
          headers: { 'content-type': 'application/json', 'retry-after': '45' },
        },
      ),
    );

    const client = new ZenQuaApiClient(() => 'tok-123', 'http://localhost:4000/api/v1');
    try {
      await client.downloadReportCsv('hh-1', { from: '2026-12-01', to: '2026-12-09' });
      expect.unreachable('Should throw ApiClientError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(429);
      expect(apiErr.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(apiErr.retryAfterSeconds).toBe(45);
      expect(mapApiErrorToIndonesian(apiErr)).toContain('45 detik');
    }
  });
});
