import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../../app.factory.js';
import { parseApiEnv } from '../../config/env.schema.js';
import { type DatabaseService } from '../../database/database.service.js';

describe('Health & Foundation HTTP Skeleton (Fastify inject)', () => {
  let app: NestFastifyApplication;
  let dbUp = true;

  beforeAll(async () => {
    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      API_HOST: '127.0.0.1',
      API_PORT: '4000',
      WEB_ORIGIN: 'http://localhost:3000',
      LOG_LEVEL: 'silent',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public',
      DB_POOL_MAX: '2',
      DB_POOL_IDLE_TIMEOUT_MS: '5000',
      DB_POOL_CONNECTION_TIMEOUT_MS: '2000',
      AI_ENABLED: 'false',
    });

    const fakeDb: Pick<DatabaseService, 'ping' | 'onModuleDestroy'> = {
      ping: async () => dbUp,
      onModuleDestroy: async () => undefined,
    };

    app = await createApp(config, { databaseOverride: fakeDb as DatabaseService });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns liveness JSON with echoed x-request-id and security headers', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
      headers: { 'x-request-id': 'phase2-smoke-01' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['x-request-id']).toBe('phase2-smoke-01');
    expect(res.headers['x-content-type-options']).toBe('nosniff');

    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('zenqua-api');
    expect(body.environment).toBe('test');
    expect(body.requestId).toBe('phase2-smoke-01');
    expect(typeof body.uptimeSeconds).toBe('number');
  });

  it('GET /api/v1/health/ready returns 200 when database is up and 503 safe error when down', async () => {
    dbUp = true;
    const okRes = await app.inject({ method: 'GET', url: '/api/v1/health/ready' });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().checks).toEqual({ database: 'up' });

    dbUp = false;
    const downRes = await app.inject({ method: 'GET', url: '/api/v1/health/ready' });
    expect(downRes.statusCode).toBe(503);
    const downBody = downRes.json();
    expect(downBody.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(downBody.error.requestId).toBe(downRes.headers['x-request-id']);
    dbUp = true;
  });

  it('returns canonical 404 ErrorResponse with requestId for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.requestId).toBe(res.headers['x-request-id']);
  });
});
