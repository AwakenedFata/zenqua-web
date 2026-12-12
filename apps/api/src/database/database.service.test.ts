import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../app.factory.js';
import { parseApiEnv } from '../config/env.schema.js';
import { DatabaseService } from './database.service.js';

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://zenqua_app_runtime:zenqua_local_runtime_pass@localhost:5433/zenqua_test?schema=public';

describe('DatabaseService & Real PostgreSQL Readiness (zenqua_app_runtime)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const config = parseApiEnv({
      APP_ENV: 'test',
      NODE_ENV: 'test',
      API_HOST: '127.0.0.1',
      API_PORT: '4000',
      WEB_ORIGIN: 'http://localhost:3000',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
      DB_POOL_MAX: '2',
      DB_POOL_IDLE_TIMEOUT_MS: '5000',
      DB_POOL_CONNECTION_TIMEOUT_MS: '3000',
      AI_ENABLED: 'false',
    });

    app = await createApp(config);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('connects as least-privilege zenqua_app_runtime with PrismaPg adapter and returns 200 on /api/v1/health/ready', async () => {
    const db = app.get(DatabaseService);
    expect(db.adapter).toBeDefined();

    const roleCheck = await db.pool.query<{
      current_user: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(
      `SELECT current_user, r.rolsuper, r.rolbypassrls
       FROM pg_roles r
       WHERE r.rolname = current_user`,
    );

    expect(roleCheck.rows[0]).toEqual({
      current_user: 'zenqua_app_runtime',
      rolsuper: false,
      rolbypassrls: false,
    });

    const res = await app.inject({ method: 'GET', url: '/api/v1/health/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json().checks).toEqual({ database: 'up' });
  });
});
