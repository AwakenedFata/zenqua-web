import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { API_PREFIX, isHealthResponse, REQUEST_ID_HEADER } from './index.js';

const here = dirname(fileURLToPath(import.meta.url));
const openapiSource = readFileSync(resolve(here, '../openapi.yaml'), 'utf8');

describe('@zenqua/api-contract', () => {
  it('defines OpenAPI 3.1 contract with all Phase 3 and Phase 6A /api/v1 paths and ErrorResponse', () => {
    expect(openapiSource).toContain('openapi: 3.1.0');
    expect(openapiSource).toContain('/health:');
    expect(openapiSource).toContain('/health/ready:');
    expect(openapiSource).toContain('/openapi.json:');
    expect(openapiSource).toContain('/me:');
    expect(openapiSource).toContain('/households:');
    expect(openapiSource).toContain('/households/{householdId}/meters:');
    expect(openapiSource).toContain('/households/{householdId}/meters/{meterId}/readings:');
    expect(openapiSource).toContain('/households/{householdId}/goals:');
    expect(openapiSource).toContain('/invitations/accept:');
    expect(openapiSource).toContain('/households/{householdId}/dashboard:');
    expect(openapiSource).toContain('/households/{householdId}/analytics:');
    expect(openapiSource).toContain('/households/{householdId}/anomalies/baselines:');
    expect(openapiSource).toContain('/households/{householdId}/alerts:');
    expect(openapiSource).toContain('/households/{householdId}/alerts/{alertId}:');
    expect(openapiSource).toContain('/households/{householdId}/recommendations:');
    expect(openapiSource).toContain('/households/{householdId}/recommendations/refresh:');
    expect(openapiSource).toContain(
      '/households/{householdId}/recommendations/{recommendationId}/feedback:',
    );
    expect(openapiSource).toContain('/households/{householdId}/reports/summary:');
    expect(openapiSource).toContain('/households/{householdId}/reports/export.csv:');
    expect(openapiSource).toContain('/ai/quota-status:');
    expect(openapiSource).toContain('/households/{householdId}/chat/sessions:');
    expect(openapiSource).toContain('/households/{householdId}/chat/sessions/{sessionId}:');
    expect(openapiSource).toContain(
      '/households/{householdId}/chat/sessions/{sessionId}/messages:',
    );
    expect(openapiSource).toContain('ErrorResponse:');
    expect(openapiSource).toContain('BearerAuth:');
    expect(API_PREFIX).toBe('/api/v1');
    expect(REQUEST_ID_HEADER).toBe('x-request-id');
  });

  it('validates well-formed HealthResponse payloads and rejects malformed input', () => {
    expect(
      isHealthResponse({
        status: 'ok',
        service: 'zenqua-api',
        version: '0.2.0',
        environment: 'local',
        timestamp: '2026-12-08T12:00:00.000Z',
        uptimeSeconds: 12.4,
        requestId: 'req-123',
      }),
    ).toBe(true);

    expect(isHealthResponse({ status: 'error' })).toBe(false);
    expect(isHealthResponse(null)).toBe(false);
  });
});
