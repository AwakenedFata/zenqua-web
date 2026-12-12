import { describe, expect, it } from 'vitest';
import { parseApiEnv } from './env.schema.js';

describe('parseApiEnv', () => {
  const validBase = {
    APP_ENV: 'local',
    NODE_ENV: 'development',
    API_HOST: '127.0.0.1',
    API_PORT: '4000',
    WEB_ORIGIN: 'http://localhost:3000,http://127.0.0.1:3000',
    LOG_LEVEL: 'info',
    DATABASE_URL:
      'postgresql://zenqua_app_runtime:localpass@localhost:5432/zenqua_local?schema=public',
    DB_POOL_MAX: '10',
    DB_POOL_IDLE_TIMEOUT_MS: '30000',
    DB_POOL_CONNECTION_TIMEOUT_MS: '5000',
    AI_ENABLED: 'false',
  };

  it('parses valid environment variables and splits CORS allowlist cleanly', () => {
    const config = parseApiEnv(validBase);

    expect(config.appEnv).toBe('local');
    expect(config.apiPort).toBe(4000);
    expect(config.corsOrigins).toEqual(['http://localhost:3000', 'http://127.0.0.1:3000']);
    expect(config.dbPoolMax).toBe(10);
    expect(config.aiEnabled).toBe(false);
  });

  it('rejects wildcard CORS origin in staging and production', () => {
    expect(() =>
      parseApiEnv({
        ...validBase,
        APP_ENV: 'production',
        NODE_ENV: 'production',
        WEB_ORIGIN: '*',
      }),
    ).toThrow(/CORS/i);
  });

  it('rejects invalid APP_ENV or non-postgres DATABASE_URL', () => {
    expect(() => parseApiEnv({ ...validBase, APP_ENV: 'invalid-env' })).toThrow();
    expect(() => parseApiEnv({ ...validBase, DATABASE_URL: 'mysql://localhost/bad' })).toThrow();
  });

  it('rejects non-https or placeholder SUPABASE/GROQ URLs in staging and production (SEC-MED-6)', () => {
    expect(() =>
      parseApiEnv({
        ...validBase,
        APP_ENV: 'production',
        NODE_ENV: 'production',
        WEB_ORIGIN: 'https://zenqua.example.com',
        SUPABASE_JWT_ISSUER: 'https://replace-with-your-project.supabase.co/auth/v1',
        SUPABASE_JWKS_URL: 'https://proj.supabase.co/auth/v1/.well-known/jwks.json',
      }),
    ).toThrow(/placeholder/i);

    expect(() =>
      parseApiEnv({
        ...validBase,
        APP_ENV: 'staging',
        NODE_ENV: 'production',
        WEB_ORIGIN: 'https://staging.zenqua.example.com',
        SUPABASE_JWT_ISSUER: 'https://proj.supabase.co/auth/v1',
        SUPABASE_JWKS_URL: 'https://proj.supabase.co/auth/v1/.well-known/jwks.json',
        GROQ_BASE_URL: 'http://api.groq.com/openai/v1',
      }),
    ).toThrow(/https:\/\//i);

    const validProd = parseApiEnv({
      ...validBase,
      APP_ENV: 'production',
      NODE_ENV: 'production',
      WEB_ORIGIN: 'https://zenqua.example.com',
      SUPABASE_JWT_ISSUER: 'https://proj.supabase.co/auth/v1',
      SUPABASE_JWKS_URL: 'https://proj.supabase.co/auth/v1/.well-known/jwks.json',
      GROQ_BASE_URL: 'https://api.groq.com/openai/v1',
    });
    expect(validProd.appEnv).toBe('production');
  });

  it('falls back to PaaS-injected PORT when API_PORT is unset (Railway/Render)', () => {
    const { API_PORT: _omitted, ...withoutApiPort } = validBase;
    void _omitted;
    const fromPort = parseApiEnv({ ...withoutApiPort, PORT: '8080' });
    expect(fromPort.apiPort).toBe(8080);

    const defaulted = parseApiEnv(withoutApiPort);
    expect(defaulted.apiPort).toBe(4000);
  });
});
