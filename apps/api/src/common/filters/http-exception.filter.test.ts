import { describe, expect, it } from 'vitest';
import { sanitizeRequestId } from '../logging/request-id.js';
import { formatSafeErrorResponse } from './http-exception.filter.js';

describe('Request ID & Safe Error Formatting', () => {
  it('accepts safe x-request-id headers and replaces unsafe characters to prevent log injection', () => {
    expect(sanitizeRequestId('req_abc-123.45')).toBe('req_abc-123.45');

    const replaced = sanitizeRequestId('bad\r\nSet-Cookie: evil=1');
    expect(replaced).not.toContain('\n');
    expect(replaced).not.toContain('Set-Cookie');
    expect(replaced.length).toBeGreaterThanOrEqual(16);
  });

  it('never leaks stack traces or internal database messages on 500 errors', () => {
    const payload = formatSafeErrorResponse({
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'ERROR: password authentication failed for user zenqua_app_runtime',
      requestId: 'req-500-safe',
    });

    expect(payload.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(payload.error.requestId).toBe('req-500-safe');
    expect(payload.error.message).toBe('Internal server error');
    expect(JSON.stringify(payload)).not.toContain('password');
    expect(JSON.stringify(payload)).not.toContain('zenqua_app_runtime');
  });
});
