import { describe, expect, it } from 'vitest';
import { getWebPublicEnv } from './env';

describe('getWebPublicEnv', () => {
  it('returns safe local defaults when optional env vars are omitted', () => {
    const env = getWebPublicEnv({});
    expect(env.appEnv).toBe('local');
    expect(env.apiBaseUrl).toBe('http://localhost:4000/api/v1');
  });

  it('strips trailing slashes and accepts staging/production HTTPS URLs', () => {
    const env = getWebPublicEnv({
      NEXT_PUBLIC_APP_ENV: 'staging',
      NEXT_PUBLIC_API_BASE_URL: 'https://api-staging.zenqua.example/api/v1/',
    });
    expect(env.appEnv).toBe('staging');
    expect(env.apiBaseUrl).toBe('https://api-staging.zenqua.example/api/v1');
  });

  it('rejects non-HTTP(S) URLs to prevent unsafe protocols', () => {
    expect(() =>
      getWebPublicEnv({
        NEXT_PUBLIC_API_BASE_URL: 'javascript:alert(1)',
      }),
    ).toThrow(/Invalid NEXT_PUBLIC_API_BASE_URL/);
  });
});
