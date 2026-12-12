import { describe, expect, it } from 'vitest';
import { fetchApiHealth } from './health';

describe('fetchApiHealth', () => {
  it('parses a valid /api/v1/health response using @zenqua/api-contract guard', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'zenqua-api',
          version: '0.2.0',
          environment: 'test',
          timestamp: '2026-12-08T12:00:00.000Z',
          uptimeSeconds: 5.2,
          requestId: 'req-web-1',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );

    const result = await fetchApiHealth('http://localhost:4000/api/v1', mockFetch);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.service).toBe('zenqua-api');
    }
  });

  it('degrades safely when API returns non-200 or network throws', async () => {
    const failingFetch: typeof fetch = async () => {
      throw new Error('ECONNREFUSED');
    };
    const result = await fetchApiHealth('http://localhost:4000/api/v1', failingFetch);
    expect(result).toEqual({ ok: false, reason: 'API unreachable' });
  });
});
